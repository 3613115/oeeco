type WorkGuide = {
  outcome: string;
  limitation: string;
};

// Editorial notes for the currently published demos. Creator instructions remain on each work.
export const workGuides: Partial<Record<string, WorkGuide>> = {
  "407db0b3-2fcb-44ce-a237-50831aa69ebe": {
    outcome: "Your Energy balance rises with each tap. You can spend it on stronger taps or automatic production, then return to the upgrades as your balance grows.",
    limitation: "This demo saves progress in the browser you are using. Switching browsers or clearing site data can remove your local progress.",
  },
  "8fcc2f29-d387-4a17-9ca9-872b4476a3b3": {
    outcome: "The contract tracks how many of the three objects you have banked. Releasing thrust leaves the ship drifting, so watch Velocity and brake before trying to bank the cargo.",
    limitation: "On touch screens, hold the arrows to rotate or brake, hold THRUST or REEL, and tap GRAPPLE to fire or release. The touch bar has no separate boost button.",
  },
  "5b1ba2be-7598-4670-a368-bd76b7685399": {
    outcome: "Each checked item changes the weighted readiness score. Copy note gives you a launch note with the remaining checks, ready to paste into your own release plan.",
    limitation: "Five items are checked in the starting example. Clear any you have not verified yourself: the score reflects your selections and does not test a site.",
  },
  "541e8a7d-5a97-4ea7-aad4-f8c495ee451d": {
    outcome: "Change one condition, then watch the population and food chart. Pause and select an organism to compare its traits with the overall trend.",
    limitation: "The chart tracks the current run. If you want to compare two runs, record the first result and its world seed before resetting.",
  },
  "cbfdd15d-e8e0-4fcb-8e42-f1dc5fb385c9": {
    outcome: "Each remix makes three cards with a hook, build notes, an audience, and a validation prompt. Compare the assumption each card changes before copying one.",
    limitation: "The cards are assembled from templates. They suggest directions to investigate and do not validate the idea or combine separate cards into a plan.",
  },
  "2945fae1-c5c1-4943-80a0-6534bbca3bcd": {
    outcome: "Pick the clearer lane as blocks approach and see how long you can keep the run going. Close dodges can build a combo, and the game tracks your best score in this browser.",
    limitation: "There are two lanes and one move. Time your switch before the block reaches you; there is no free steering or dash.",
  },
  "7add86fa-5c55-463b-91d7-c0af374f0eb3": {
    outcome: "Survive waves of obstacles, use the dash when it is ready, and collect shield or speed pickups while building your score.",
    limitation: "Movement, dash, and pause are documented for a physical keyboard. A phone can open and start the demo, but touch steering and dash are unverified; use a keyboard to play.",
  },
  "d36e142b-fe5a-4029-a04c-8573fd304a01": {
    outcome: "New Seed creates another composition while keeping the selected mood. Save PNG captures a still frame you can keep as a background or visual reference.",
    limitation: "The PNG does not include the animation. If downloading inside TRY is restricted by your browser, use Open Demo and export there.",
  },
  "8f9cd8f8-e265-406a-a906-874e01235b7c": {
    outcome: "Preview a poster with your headline and subtitle, then compare palettes, layouts, and glow before exporting a PNG.",
    limitation: "Long headlines can wrap differently across layouts, so check the preview before saving. If the embedded demo cannot download, export from Open Demo.",
  },
  "626acf30-ba22-4851-9142-a5f86f3df8a8": {
    outcome: "The preview combines your topic and selections into a copyable prompt. You can change the format to request a creative brief, a step plan, or structured JSON.",
    limitation: "The score describes the assembled prompt. The tool does not run a model, so check the preview and take it to your preferred AI tool if you want an answer.",
  },
};
