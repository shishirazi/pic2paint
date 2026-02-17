"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { PaletteColor } from "@/types/paint";

interface PalettePanelProps {
  palette: PaletteColor[];
  visible: boolean;
}

export default function PalettePanel({ palette, visible }: PalettePanelProps) {
  return (
    <AnimatePresence>
      {visible && palette.length > 0 && (
        <motion.div
          initial={{ opacity: 0, x: 40, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 40, scale: 0.95 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="paper-card rounded-2xl p-5"
        >
          <h2 className="text-sm font-semibold text-stone-500 uppercase tracking-wider mb-4">
            Palette
          </h2>
          <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
            {palette.map((color, i) => (
              <motion.div
                key={color.id}
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: i * 0.04, duration: 0.3 }}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-stone-50 transition-colors"
              >
                <div
                  className="w-8 h-8 rounded-md border border-stone-200 shrink-0"
                  style={{ backgroundColor: color.hex }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-stone-700">
                      {color.id}
                    </span>
                    <span className="text-xs text-stone-400 font-mono">
                      {color.hex}
                    </span>
                  </div>
                  <div className="text-xs text-stone-400">
                    {color.percentage.toFixed(1)}%
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
