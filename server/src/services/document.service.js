import prisma from '../config/database.js';
import { AppError } from '../middleware/error.middleware.js';
import { DOCUMENT_TYPES, STATUS_TRANSITIONS } from '../utils/constants.js';
import {
  generateAWBNumber,
  generateHAWBNumber,
  generateBOLNumber,
  generateDocumentNumber,
} from '../utils/awbNumber.js';
import { hydrateDocument, hydrateDocuments, dehydrateDocumentData, parseJsonField } from '../utils/sqlite-helpers.js';

/**
 * Get the document category from document type.
 */
function getCategoryFromType(documentType) {
  const meta = DOCUMENT_TYPES[documentType];
  return meta?.category || 'OTHER';
}

/**
 * Auto-generate document number based on document type.
 */
function autoGenerateNumber(documentType, data = {}) {
  switch (documentType) {
    case 'MAWB':
    case 'FWB':
    case 'XFWB':
      return generateAWBNumber(data.awbPrefix || '000');
    case 'HAWB':
    case 'FHL':
    case 'XFZB':
    case 'HAWB_FHL':
      return generateHAWBNumber(data.agentCode);
    case 'BILL_OF_LADING':
      return generateBOLNumber(data.carrierCode);
    default:
      return generateDocumentNumber(documentType.substring(0, 3));
  }
}

/**
 * Compute the next sequential SALES Tax Invoice number by scanning ALL records
 * in the database (no 100-row cap), including CANCELLED ones so issued GST
 * numbers are never accidentally reused.
 */
export async function computeNextInvoiceNumber(userId, options = {}) {
  const now = new Date();
  const currentMonth = now.getMonth();
  const fullYear = now.getFullYear();
  const defaultStartYear = currentMonth >= 3 ? fullYear : fullYear - 1;
  const defaultFy = `${defaultStartYear}-${(defaultStartYear + 1).toString().slice(-2)}`;

  const fyStr = (options.fy && String(options.fy).trim()) || defaultFy;
  const configuredPrefix = (options.prefix && String(options.prefix).trim()) || 'INV/';
  const padding = Math.max(1, parseInt(options.padding, 10) || 3);
  const baseStartSeq = Math.max(1, parseInt(options.startSequence, 10) || 1);
  const suffix = options.suffix ? `/${String(options.suffix).trim().replace(/^\/+|\/+$/g, '')}` : '';

  const allTaxInvoices = await prisma.document.findMany({
    where: {
      documentType: 'TAX_INVOICE',
      createdById: userId,
    },
    select: {
      documentNumber: true,
      title: true,
      status: true,
      data: true,
    },
  });

  const activeSalesInvoices = allTaxInvoices.filter((doc) => {
    const d = parseJsonField(doc.data, {});
    const isPurchase =
      d?.invoiceKind === 'PURCHASE' ||
      d?.isPurchase === true ||
      (doc.title || '').toLowerCase().includes('purchase');
    return !isPurchase;
  });

  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fyShort = fyStr.length === 7 ? fyStr.slice(2, 4) + '-' + fyStr.slice(5) : fyStr;
  const escapedFy = escapeRegex(fyStr);
  const escapedFyShort = escapeRegex(fyShort);
  const escapedPrefix = escapeRegex(configuredPrefix);

  let maxSeq = baseStartSeq - 1;
  let effectivePrefix = configuredPrefix;

  const configuredPattern = new RegExp(`${escapedPrefix}(\\d+).*?(${escapedFy}|${escapedFyShort})`, 'i');
  for (const doc of activeSalesInvoices) {
    const d = parseJsonField(doc.data, {});
    const invNo = String(doc.documentNumber || d?.invoiceNumber || '').trim();
    const match = invNo.match(configuredPattern);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  // Auto-detect prefix if user has an existing series with a different prefix (e.g. DGR/025/2026-27)
  if (maxSeq === baseStartSeq - 1) {
    const anyPrefixPattern = new RegExp(`^([A-Z0-9-]+\\/)(\\d+).*?(${escapedFy}|${escapedFyShort})`, 'i');
    for (const doc of activeSalesInvoices) {
      const d = parseJsonField(doc.data, {});
      const invNo = String(doc.documentNumber || d?.invoiceNumber || '').trim();
      const match = invNo.match(anyPrefixPattern);
      if (match) {
        const seq = parseInt(match[2], 10);
        if (!isNaN(seq) && seq > maxSeq) {
          maxSeq = seq;
          effectivePrefix = match[1];
        }
      }
    }
  }

  const nextSeq = maxSeq + 1;
  const paddedSeq = String(nextSeq).padStart(padding, '0');
  const nextNumber = `${effectivePrefix}${paddedSeq}/${fyStr}${suffix}`;

  return {
    nextInvoiceNumber: nextNumber,
    sequence: nextSeq,
    prefix: effectivePrefix,
    fy: fyStr,
    totalScanned: activeSalesInvoices.length,
  };
}

/**
 * Create a new document.
 */
export async function createDocument({ documentType, title, documentNumber, data, packages }, userId) {
  const category = getCategoryFromType(documentType);

  let docNumber = documentNumber || data?.invoiceNumber;
  if (typeof docNumber === 'string') {
    docNumber = docNumber.trim();
  }

  if (!docNumber) {
    if (documentType === 'TAX_INVOICE') {
      const nextInfo = await computeNextInvoiceNumber(userId);
      docNumber = nextInfo.nextInvoiceNumber;
    } else {
      docNumber = autoGenerateNumber(documentType, data);
    }
  } else if (documentType === 'TAX_INVOICE') {
    // Prevent accidentally creating a duplicate active sales invoice number
    const isPurchase = data?.invoiceKind === 'PURCHASE' || data?.isPurchase === true;
    if (!isPurchase) {
      const duplicate = await prisma.document.findFirst({
        where: {
          createdById: userId,
          documentType: 'TAX_INVOICE',
          documentNumber: docNumber,
          status: { not: 'CANCELLED' },
        },
        select: { id: true, data: true },
      });
      if (duplicate) {
        const dupData = parseJsonField(duplicate.data, {});
        if (dupData?.invoiceKind !== 'PURCHASE' && dupData?.isPurchase !== true) {
          throw new AppError(
            `Invoice number "${docNumber}" already exists. Please use a unique invoice number.`,
            409
          );
        }
      }
    }
  }

  const finalData = documentType === 'TAX_INVOICE' ? { ...(data || {}), invoiceNumber: docNumber } : (data || {});

  const document = await prisma.document.create({
    data: {
      documentType,
      category,
      title: title || `${DOCUMENT_TYPES[documentType]?.name || documentType} - ${docNumber}`,
      documentNumber: docNumber,
      data: dehydrateDocumentData(finalData),
      createdById: userId,
      statusHistory: {
        create: {
          status: 'DRAFT',
          note: 'Document created',
          changedBy: userId,
        },
      },
      ...(packages && packages.length > 0 && {
        packages: {
          create: packages,
        },
      }),
    },
    include: {
      packages: true,
      statusHistory: { orderBy: { changedAt: 'desc' } },
      createdBy: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  return hydrateDocument(document);
}

/**
 * Get all documents with pagination, filtering, and search.
 */
export async function getAllDocuments(userId, query = {}) {
  const pageNum = Number(query.page) || 1;
  const limitNum = Number(query.limit) || 20;
  const {
    search,
    documentType,
    category,
    status,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const where = {
    createdById: userId,
    ...(documentType && { documentType }),
    ...(category && { category }),
    ...(status ? { status } : { status: { not: 'CANCELLED' } }),
    ...(search && {
      OR: [
        { documentNumber: { contains: search, ...(process.env.ELECTRON_EMBEDDED === 'true' ? {} : { mode: 'insensitive' }) } },
        { title: { contains: search, ...(process.env.ELECTRON_EMBEDDED === 'true' ? {} : { mode: 'insensitive' }) } },
      ],
    }),
  };

  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        statusHistory: { orderBy: { changedAt: 'desc' } },
        _count: { select: { packages: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
    }),
    prisma.document.count({ where }),
  ]);

  return {
    documents: hydrateDocuments(documents),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  };
}

/**
 * Get a single document by ID.
 */
export async function getDocumentById(id, userId) {
  const document = await prisma.document.findFirst({
    where: { id, createdById: userId },
    include: {
      packages: { orderBy: { pieceNumber: 'asc' } },
      statusHistory: { orderBy: { changedAt: 'desc' } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  if (!document) {
    throw new AppError('Document not found', 404);
  }

  return hydrateDocument(document);
}

/**
 * Update a document.
 */
export async function updateDocument(id, userId, updateData) {
  const existing = await prisma.document.findFirst({
    where: { id, createdById: userId },
  });

  if (!existing) {
    throw new AppError('Document not found', 404);
  }

  // Only allow editing non-cancelled documents
  if (existing.documentType !== 'TAX_INVOICE' && existing.status === 'CANCELLED') {
    throw new AppError(`Cannot edit document in ${existing.status} status`, 400);
  }

  const { packages, status, statusNote, ...docData } = updateData;

  // Build update query
  const updateQuery = {
    ...docData,
    version: { increment: 1 },
    ...(status && { status }),
    ...(docData.data && {
      data: dehydrateDocumentData({ ...parseJsonField(existing.data, {}), ...docData.data }),
    }),
    ...(status && {
      statusHistory: {
        create: {
          status,
          note: statusNote || `Status updated to ${status}`,
          changedBy: userId,
        },
      },
    }),
  };

  // Handle packages update — delete all and recreate
  if (packages !== undefined) {
    await prisma.package.deleteMany({ where: { documentId: id } });

    if (packages.length > 0) {
      updateQuery.packages = {
        create: packages.map(({ id: _pkgId, ...pkg }) => pkg),
      };
    }
  }

  const document = await prisma.document.update({
    where: { id },
    data: updateQuery,
    include: {
      packages: { orderBy: { pieceNumber: 'asc' } },
      statusHistory: { orderBy: { changedAt: 'desc' } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  return hydrateDocument(document);
}

/**
 * Delete a document (Soft delete — archives document and marks as CANCELLED).
 */
export async function deleteDocument(id, userId) {
  const isDesktop = process.env.ELECTRON_EMBEDDED === 'true';
  const existing = await prisma.document.findFirst({
    where: isDesktop ? { id } : { id, createdById: userId },
  });

  if (!existing) {
    throw new AppError('Document not found', 404);
  }

  // Soft delete: Mark document as CANCELLED and preserve records in db
  const currentData = parseJsonField(existing.data, {});
  await prisma.document.update({
    where: { id },
    data: {
      status: 'CANCELLED',
      data: dehydrateDocumentData({
        ...currentData,
        isDeleted: true,
        deletedAt: new Date().toISOString(),
      }),
      statusHistory: {
        create: {
          status: 'CANCELLED',
          note: 'Document soft-deleted (archived)',
          changedBy: userId,
        },
      },
    },
  });

  // Preserve local disk archive files (.pdf and .json) on soft-delete so GST records remain recoverable
  return { message: 'Document soft-deleted (archived) successfully' };
}

/**
 * Duplicate a document.
 */
export async function duplicateDocument(id, userId) {
  const original = await prisma.document.findFirst({
    where: { id, createdById: userId },
    include: { packages: true },
  });

  if (!original) {
    throw new AppError('Document not found', 404);
  }

  // Generate new document number
  const newNumber = autoGenerateNumber(original.documentType, original.data);

  const duplicate = await prisma.document.create({
    data: {
      documentType: original.documentType,
      category: original.category,
      title: `Copy of ${original.title}`,
      documentNumber: newNumber,
      data: typeof original.data === 'string' ? original.data : dehydrateDocumentData(original.data),
      status: 'DRAFT',
      createdById: userId,
      statusHistory: {
        create: {
          status: 'DRAFT',
          note: `Duplicated from ${original.documentNumber}`,
          changedBy: userId,
        },
      },
      ...(original.packages.length > 0 && {
        packages: {
          create: original.packages.map(({ id: _id, documentId: _docId, createdAt: _ca, ...pkg }) => pkg),
        },
      }),
    },
    include: {
      packages: true,
      statusHistory: { orderBy: { changedAt: 'desc' } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  return hydrateDocument(duplicate);
}

/**
 * Update document status with transition validation.
 */
export async function updateDocumentStatus(id, userId, { status, note }) {
  const existing = await prisma.document.findFirst({
    where: { id, createdById: userId },
  });

  if (!existing) {
    throw new AppError('Document not found', 404);
  }

  // Validate status transition
  const allowedTransitions = STATUS_TRANSITIONS[existing.status] || [];
  if (!allowedTransitions.includes(status)) {
    throw new AppError(
      `Cannot transition from ${existing.status} to ${status}. Allowed: ${allowedTransitions.join(', ')}`,
      400
    );
  }

  const document = await prisma.document.update({
    where: { id },
    data: {
      status,
      statusHistory: {
        create: {
          status,
          note,
          changedBy: userId,
        },
      },
    },
    include: {
      packages: { orderBy: { pieceNumber: 'asc' } },
      statusHistory: { orderBy: { changedAt: 'desc' } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  return hydrateDocument(document);
}

/**
 * Get status history for a document.
 */
export async function getDocumentHistory(id, userId) {
  const document = await prisma.document.findFirst({
    where: { id, createdById: userId },
    select: { id: true },
  });

  if (!document) {
    throw new AppError('Document not found', 404);
  }

  const history = await prisma.statusHistory.findMany({
    where: { documentId: id },
    orderBy: { changedAt: 'desc' },
  });

  return history;
}
