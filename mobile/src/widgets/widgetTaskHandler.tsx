import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CargoHubQuickActionsWidget,
  CargoHubRecentDocsWidget,
  CargoHubStatsWidget,
  buildWidgetSnapshot,
} from './CargoHubWidgets';
import { DocumentRecord } from '../types';

const DOCS_CACHE_KEY = 'cargoms_docs_cache';

async function loadSnapshot() {
  try {
    const raw = await AsyncStorage.getItem(DOCS_CACHE_KEY);
    const docs: DocumentRecord[] = raw ? JSON.parse(raw) : [];
    return buildWidgetSnapshot(Array.isArray(docs) ? docs : []);
  } catch {
    return buildWidgetSnapshot([]);
  }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const widgetInfo = props.widgetInfo;
  const name = widgetInfo.widgetName;

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const snapshot = await loadSnapshot();
      if (name === 'CargoHubStats') {
        props.renderWidget(<CargoHubStatsWidget snapshot={snapshot} />);
      } else if (name === 'CargoHubQuickActions') {
        props.renderWidget(<CargoHubQuickActionsWidget />);
      } else if (name === 'CargoHubRecentDocs') {
        props.renderWidget(<CargoHubRecentDocsWidget snapshot={snapshot} />);
      }
      break;
    }
    case 'WIDGET_DELETED':
    case 'WIDGET_CLICK':
    default:
      break;
  }
}
