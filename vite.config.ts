import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Относительные пути: игра работает и на /games/mafia/, и с корня домена.
  base: "./",
  plugins: [react(), tailwindcss()],
});
