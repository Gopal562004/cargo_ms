import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { DocumentRecord } from '../types';

export interface WidgetSnapshot {
  totalDocs: number;
  draftCount: number;
  salesTotal: number;
  invoiceCount: number;
  recentDocs: Array<{
    id: string;
    number: string;
    party: string;
    status: string;
    amount: string;
  }>;
}

function formatINRShort(val: number): string {
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
  return `₹${Math.round(val)}`;
}

export function buildWidgetSnapshot(docs: DocumentRecord[]): WidgetSnapshot {
  const salesInvoices = docs.filter(
    (d) => d.documentType === 'TAX_INVOICE' && d.data?.invoiceKind !== 'PURCHASE'
  );
  const salesTotal = salesInvoices.reduce(
    (sum, d) => sum + Number(d.data?.grandTotal || d.data?.totalAmount || 0),
    0
  );
  const draftCount = docs.filter((d) => d.status === 'DRAFT').length;

  const recentDocs = docs.slice(0, 3).map((d) => ({
    id: d.id,
    number: d.documentNumber || d.documentType,
    party:
      d.data?.buyerName ||
      d.data?.vendorName ||
      d.data?.shipperName ||
      d.documentType,
    status: (d.status || 'DRAFT').replace(/_/g, ' '),
    amount:
      d.data?.grandTotal || d.data?.totalAmount
        ? `₹${Number(d.data.grandTotal || d.data.totalAmount).toLocaleString('en-IN')}`
        : '',
  }));

  return {
    totalDocs: docs.length,
    draftCount,
    salesTotal,
    invoiceCount: salesInvoices.length,
    recentDocs,
  };
}

/**
 * Widget 1: CargoHub Revenue & Docs Summary (4x2)
 */
export function CargoHubStatsWidget({ snapshot }: { snapshot: WidgetSnapshot }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0f1c2b',
        borderRadius: 12,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'cargoms://dashboard' }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <TextWidget
          text="CargoHub"
          style={{ fontSize: 15, fontWeight: '700', color: '#ffffff' }}
        />
        <FlexWidget
          style={{
            backgroundColor: '#0f4c75',
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 4,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'cargoms://new-invoice' }}
        >
          <TextWidget
            text="+ Invoice"
            style={{ fontSize: 11, fontWeight: '700', color: '#ffffff' }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          flexDirection: 'row',
          width: 'match_parent',
          justifyContent: 'space-between',
          marginTop: 8,
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text="SALES REVENUE"
            style={{ fontSize: 9, fontWeight: '700', color: '#8fa9c2' }}
          />
          <TextWidget
            text={formatINRShort(snapshot.salesTotal)}
            style={{ fontSize: 21, fontWeight: '700', color: '#2dd4bf' }}
          />
          <TextWidget
            text={`${snapshot.invoiceCount} invoice(s)`}
            style={{ fontSize: 10, color: '#a8bdd1' }}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
          <TextWidget
            text="TOTAL DOCS"
            style={{ fontSize: 9, fontWeight: '700', color: '#8fa9c2' }}
          />
          <TextWidget
            text={String(snapshot.totalDocs)}
            style={{ fontSize: 21, fontWeight: '700', color: '#ffffff' }}
          />
          <TextWidget
            text={`${snapshot.draftCount} draft`}
            style={{ fontSize: 10, color: '#fbbf24' }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}

/**
 * Widget 2: CargoHub Quick Actions Bar (4x1)
 */
export function CargoHubQuickActionsWidget() {
  const actions: Array<{ label: string; uri: string; bg: `#${string}` }> = [
    { label: '+ Invoice', uri: 'cargoms://new-invoice', bg: '#0f4c75' },
    { label: '+ MAWB', uri: 'cargoms://new-mawb', bg: '#1d5fa7' },
    { label: 'Docs', uri: 'cargoms://documents', bg: '#1f3347' },
    { label: 'Billing', uri: 'cargoms://billing', bg: '#0f766e' },
  ];

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0f1c2b',
        borderRadius: 12,
        padding: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexGap: 6,
      }}
    >
      {actions.map((a) => (
        <FlexWidget
          key={a.label}
          style={{
            flex: 1,
            height: 'match_parent',
            backgroundColor: a.bg,
            borderRadius: 6,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 4,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: a.uri }}
        >
          <TextWidget
            text={a.label}
            style={{ fontSize: 12, fontWeight: '700', color: '#ffffff' }}
          />
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/**
 * Widget 3: CargoHub Recent Documents List (4x3)
 */
export function CargoHubRecentDocsWidget({ snapshot }: { snapshot: WidgetSnapshot }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0f1c2b',
        borderRadius: 12,
        padding: 12,
        flexDirection: 'column',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'cargoms://documents' }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
          marginBottom: 8,
        }}
      >
        <TextWidget
          text="Recent Documents"
          style={{ fontSize: 13, fontWeight: '700', color: '#ffffff' }}
        />
        <TextWidget
          text="View all"
          style={{ fontSize: 11, fontWeight: '600', color: '#6bb3e8' }}
        />
      </FlexWidget>

      {snapshot.recentDocs.length === 0 ? (
        <FlexWidget
          style={{ flex: 1, justifyContent: 'center', alignItems: 'center', width: 'match_parent' }}
        >
          <TextWidget
            text="Open CargoHub to sync documents"
            style={{ fontSize: 11, color: '#8fa9c2' }}
          />
        </FlexWidget>
      ) : (
        snapshot.recentDocs.map((doc) => (
          <FlexWidget
            key={doc.id}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: 'match_parent',
              backgroundColor: '#162638',
              borderRadius: 6,
              paddingHorizontal: 9,
              paddingVertical: 6,
              marginBottom: 5,
            }}
            clickAction="OPEN_URI"
            clickActionData={{ uri: `cargoms://document/${doc.id}` }}
          >
            <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
              <TextWidget
                text={doc.number}
                style={{ fontSize: 11, fontWeight: '700', color: '#ffffff' }}
                maxLines={1}
              />
              <TextWidget
                text={doc.party}
                style={{ fontSize: 9.5, color: '#9bb3c9' }}
                maxLines={1}
              />
            </FlexWidget>
            <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
              {doc.amount ? (
                <TextWidget
                  text={doc.amount}
                  style={{ fontSize: 11, fontWeight: '700', color: '#2dd4bf' }}
                />
              ) : null}
              <TextWidget
                text={doc.status}
                style={{ fontSize: 8.5, fontWeight: '700', color: '#fbbf24' }}
              />
            </FlexWidget>
          </FlexWidget>
        ))
      )}
    </FlexWidget>
  );
}
