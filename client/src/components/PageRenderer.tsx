import React from 'react';
import dynamic from 'next/dynamic';
import type { ApiResponse, Widget } from '@/types';

const HeroSlider = dynamic(() => import('./widgets/HeroSlider'));
const MovieRow = dynamic(() => import('./widgets/MovieRow'));
const ActorList = dynamic(() => import('./widgets/ActorList'));
const Banner = dynamic(() => import('./widgets/Banner'));
const SpecialContent = dynamic(() => import('./widgets/SpecialContent'));
const DailySuggestion = dynamic(() => import('./widgets/DailySuggestion'));
const CollectionWidget = dynamic(() => import('./widgets/CollectionWidget'));
const SmartWidget = dynamic(() => import('./widgets/SmartWidget'));

const WIDGET_COMPONENTS = {
  HeroSlider,
  MovieRow,
  ActorList,
  Banner,
  SpecialContent,
  DailySuggestion,
  CollectionWidget,
  smart_widget: SmartWidget,
};

/**
 * PageRenderer Component
 *
 * This component is responsible for dynamically rendering the page layout
 * based on the configuration received from the backend.
 * It maps widget types (e.g., 'HeroSlider', 'MovieRow') to actual React components.
 *
 * Role: Central UI Builder
 */
type PageLayout =
  | Widget[]
  | { widgets?: Widget[] }
  | ApiResponse<Widget[]>
  | null
  | undefined;

const PageRenderer = ({ layout }: { layout: PageLayout }) => {
  // Normalize input: layout can be { widgets: [] } OR just [] OR { success: true, data: [] }
  let widgets: Widget[] = [];

  if (Array.isArray(layout)) {
    widgets = layout;
  } else if (layout && 'widgets' in layout && Array.isArray(layout.widgets)) {
    widgets = layout.widgets;
  } else if (layout && 'data' in layout && Array.isArray(layout.data)) {
    // Handle API response wrapper { success: true, data: [...] } if passed directly
    widgets = layout.data;
  }

  if (!widgets || widgets.length === 0) {
    return (
      <div className='text-white text-center py-20'>No content available</div>
    );
  }

  return (
    <div className='flex flex-col gap-8'>
      {widgets.map((widget: any, index: number) => {
        // Resolve the component based on the widget type string
        const Component = (WIDGET_COMPONENTS as any)[widget.type];
        if (!Component) {
          console.warn(`Unknown widget type: ${widget.type}`);
          return null;
        }

        // Render the widget with its specific data and settings
        return (
          <Component
            key={widget.id || index}
            data={widget.data}
            settings={widget.settings}
            title={widget.title}
          />
        );
      })}
    </div>
  );
};

export default PageRenderer;
