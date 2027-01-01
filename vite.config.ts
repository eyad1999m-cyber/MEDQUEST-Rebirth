import { defineConfig } from "vite";
import { professorApi } from "./dev/professorApi";
import { offlineList } from "./dev/offlineList";

// Lazy features (Desk Rush, Focus Laboratory) must only depend on chunks that
// the page has already loaded. A small chunk shared only by lazy features would
// be fetched on demand; if that fetch fails offline, the browser caches the
// failed module and Retry cannot recover it without a page reload.
// Icons are tiny and the shell already uses lucide-react, so every icon goes
// into one chunk that index.html loads up front. The small demo question bank,
// shared by Desk Rush, Monster Battle and Bomb Defusal, and the battle sounds ride in the same chunk.
export default defineConfig({
  plugins: [professorApi(), offlineList()],
  worker: { format: "es" }, // the voice worker loads its parts as they are needed
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "icons", test: /[\\/]node_modules[\\/].*lucide-react[\\/]|[\\/]src[\\/]rush[\\/]questions\.ts$|[\\/]src[\\/]battle[\\/]sfx\.ts$|[\\/]src[\\/]rush[\\/]LecturePicker\.tsx$|[\\/]src[\\/]qbook[\\/]|[\\/]src[\\/]shop[\\/]Pet\.tsx$|[\\/]src[\\/]focus[\\/]labRun\.ts$|[\\/]src[\\/]avatar[\\/](Portrait|recolor|classify|backHair|girlHair|heads)\.(tsx?|json)$/ }],
        },
      },
    },
  },
});
