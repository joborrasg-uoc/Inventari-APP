/**
*	APARTATS GRÀFICS
*/

import { getInventoryMetrics } from './state.js';

let p5Instance = null;

//S'instancia el sketch de p5.js i es genera el canvas amb els gràfics de barres --> Només s'instancia un cop.
export function initResumSketch() {
  if (p5Instance) return;

  const sketch = (p) => {
    // Valors animats per suavitzar la transició de les barres
    let animatedHeights = [0, 0, 0, 0, 0];

    //Configuració inicial del canvas i estil de text
    p.setup = () => {
      const container = document.getElementById('p5-canvas-container');
      const w = container ? container.clientWidth : 340;
      const canvas = p.createCanvas(w, 250);
      canvas.parent('p5-canvas-container');
      p.textFont('Inter, system-ui, sans-serif');
    };

    //Funció de dibuix del gràfic de barres
    p.draw = () => {
      p.background('#0f172a');

      const m = getInventoryMetrics();
      const bars = [
        { label: 'Total', value: m.totalArticles, color: '#00d2ff' },
        { label: 'Unitats 0', value: m.zeroUnits, color: '#ef4444' },
        { label: 'Manuals', value: m.manualArticles, color: '#eab308' },
        { label: 'Amb Desc.', value: m.withDescription, color: '#f97316' },
        { label: 'Promig', value: m.avgQuantity, color: '#22c55e' }
      ];

      const maxValue = Math.max(5, ...bars.map((b) => b.value));
      const chartTop = 34;
      const chartBottom = p.height - 38;
      const maxBarHeight = chartBottom - chartTop;
      const colWidth = p.width / bars.length;

      // Línia base
      p.stroke('#334155');
      p.line(12, chartBottom, p.width - 12, chartBottom);

      //Dibuix de les barres i etiquetes
      bars.forEach((bar, idx) => {
        const targetH = (bar.value / maxValue) * maxBarHeight;
        animatedHeights[idx] = p.lerp(animatedHeights[idx], targetH, 0.12);

        const barW = Math.min(36, colWidth * 0.55);
        const x = idx * colWidth + (colWidth - barW) / 2;
        const y = chartBottom - animatedHeights[idx];

        // Barra
        p.noStroke();
        p.fill(bar.color);
        p.rect(x, y, barW, animatedHeights[idx], 6, 6, 0, 0);

        // Valor numèric superior
        p.fill('#f8fafc');
        p.textAlign(p.CENTER, p.BOTTOM);
        p.textSize(12);
        p.text(bar.value, x + barW / 2, y - 4);

        // Etiqueta inferior
        p.fill('#94a3b8');
        p.textAlign(p.CENTER, p.TOP);
        p.textSize(10);
        p.text(bar.label, x + barW / 2, chartBottom + 8);
      });
    };

    p.windowResized = () => {
      const container = document.getElementById('p5-canvas-container');
      if (container && container.clientWidth > 0) {
        p.resizeCanvas(container.clientWidth, 250);
      }
    };
  };

  p5Instance = new window.p5(sketch);
}

export function refreshResumCanvas() {
  if (p5Instance) {
    p5Instance.windowResized();
  }
}