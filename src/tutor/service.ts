import {
  example,
  lecture,
  question,
  type Chat,
  type Preferences,
  type Reply,
} from "./model";
export type TutorRequest = Pick<Chat, "mode" | "selected" | "turns"> & {
  preferences: Preferences;
  prompt: string;
};
export interface TutorService {
  respond(request: TutorRequest, signal: AbortSignal): Promise<Reply>;
}
export const demoService: TutorService = {
  async respond({ selected, prompt }, signal) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 1600);
      signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          reject(new Error("Stopped"));
        },
        { once: true },
      );
    });
    if (prompt === question || prompt === "Quiz me") {
      if (!selected.some((s) => s.id === lecture.id))
        throw new Error(
          "Select the sample Cardiac Cycle lecture in Sources, then retry.",
        );
      return example(selected);
    }
    return {
      text: "This local demo cannot answer custom prompts or read attachments. Try the scripted **Cardiac Cycle** example below.",
      refs: [],
    };
  },
};
