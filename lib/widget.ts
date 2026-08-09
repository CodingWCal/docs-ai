/** Widget script — Phase 4 (stub: /api/widget/:embedKey.js returns this builder output). */

export interface WidgetConfig {
  embedKey: string;
  accent: string;
  title: string;
}

export function widgetSnippet(config: WidgetConfig): string {
  return `/** DocsAI widget (development build — config). */
(function () {
  var c = ${JSON.stringify(config)};
  console.log("[docsai:widget] loaded for", c.embedKey);
})();`;
}