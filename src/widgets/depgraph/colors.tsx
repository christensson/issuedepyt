export interface ColorPaletteItem {
  fg: string;
  bg: string;
}

export interface GraphPalette {
  nodeBackground: string;
  nodeText: string;
  nodeBorder: string;
  selectionOutline: string;
  edgeLine: string;
  edgeSelectedLine: string;
  edgeLabelBackground: string;
  edgeLabelText: string;
}

export const LIGHT_GRAPH_PALETTE: GraphPalette = {
  nodeBackground: "#FFFFFF",
  nodeText: "#27282E",
  nodeBorder: "#6C707E",
  selectionOutline: "#27282E",
  edgeLine: "#2E55A3",
  edgeSelectedLine: "#223C72",
  edgeLabelBackground: "#ffffff",
  edgeLabelText: "#000000",
};

// The dark palette follows Ring UI's dark variables. The canvas itself is pure
// black from the stylesheet, while nodes and edge labels use the dark surfaces.
export const DARK_GRAPH_PALETTE: GraphPalette = {
  nodeBackground: "#2b2d30",
  nodeText: "#ffffff",
  nodeBorder: "#9da0a8",
  selectionOutline: "#ffffff",
  edgeLine: "#99bbff",
  edgeSelectedLine: "#6b9bfa",
  edgeLabelBackground: "#1e1f22",
  edgeLabelText: "#ffffff",
};

/* Colors from https://www.jetbrains.com/help/youtrack/devportal/Color-Indices.html */
export const COLOR_PALETTE: ColorPaletteItem[] = [
  /* 0 */ { fg: "#444", bg: "#fff" },
  /* 1 */ { fg: "#fff", bg: "#8d5100" },
  /* 2 */ { fg: "#fff", bg: "#ce6700" },
  /* 3 */ { fg: "#fff", bg: "#409600" },
  /* 4 */ { fg: "#fff", bg: "#0070e4" },
  /* 5 */ { fg: "#fff", bg: "#900052" },
  /* 6 */ { fg: "#fff", bg: "#0050a1" },
  /* 7 */ { fg: "#fff", bg: "#2f9890" },
  /* 8 */ { fg: "#fff", bg: "#8e1600" },
  /* 9 */ { fg: "#fff", bg: "#dc0083" },
  /* 10 */ { fg: "#fff", bg: "#7dbd36" },
  /* 11 */ { fg: "#fff", bg: "#ff7123" },
  /* 12 */ { fg: "#fff", bg: "#ff7bc3" },
  /* 13 */ { fg: "#444", bg: "#fed74a" },
  /* 14 */ { fg: "#444", bg: "#b7e281" },
  /* 15 */ { fg: "#45818e", bg: "#d8f7f3" },
  /* 16 */ { fg: "#888", bg: "#e6e6e6" },
  /* 17 */ { fg: "#4da400", bg: "#e6f6cf" },
  /* 18 */ { fg: "#b45f06", bg: "#ffee9c" },
  /* 19 */ { fg: "#444", bg: "#ffc8ea" },
  /* 20 */ { fg: "#fff", bg: "#e30000" },
  /* 21 */ { fg: "#3d85c6", bg: "#e0f1fb" },
  /* 22 */ { fg: "#dc5766", bg: "#fce5f1" },
  /* 23 */ { fg: "#b45f06", bg: "#f7e9c1" },
  /* 24 */ { fg: "#444", bg: "#92e1d5" },
  /* 25 */ { fg: "#444", bg: "#a6e0fc" },
  /* 26 */ { fg: "#444", bg: "#e0c378" },
  /* 27 */ { fg: "#444", bg: "#bababa" },
  /* 28 */ { fg: "#fff", bg: "#25beb2" },
  /* 29 */ { fg: "#fff", bg: "#42a3df" },
  /* 30 */ { fg: "#fff", bg: "#878787" },
  /* 31 */ { fg: "#fff", bg: "#4d4d4d" },
  /* 32 */ { fg: "#fff", bg: "#246512" },
  /* 33 */ { fg: "#fff", bg: "#00665e" },
  /* 34 */ { fg: "#fff", bg: "#553000" },
  /* 35 */ { fg: "#fff", bg: "#1a1a1a" },
];

export const hexToRgb = (color: string): [number, number, number] | undefined => {
  const hexColor = color.trim().replace("#", "");
  if (hexColor.length === 6) {
    const r = parseInt(hexColor.substring(0, 2), 16);
    const g = parseInt(hexColor.substring(2, 4), 16);
    const b = parseInt(hexColor.substring(4), 16);
    return [r, g, b];
  } else if (hexColor.length === 3) {
    const r = parseInt(hexColor.substring(0, 1), 16) * 16;
    const g = parseInt(hexColor.substring(1, 2), 16) * 16;
    const b = parseInt(hexColor.substring(2), 16) * 16;
    return [r, g, b];
  }
  return undefined;
};

export const rgbToHex = (rgb: Array<number>): string => {
  return "#" + rgb.map((x) => x.toString(16).padStart(2, "0")).join("");
};
