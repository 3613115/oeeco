import type { Work } from "./data";

interface Guide {
  title: string;
  description: string;
  desktop: string;
  touch: string;
  heading: string;
  tip: string;
}

export const gameGuides: Record<NonNullable<Work["nativeGame"]>, Guide> = {
  "thimble-greens": {
    title: "Thimble Greens – Play 36 Holes of Mini Golf Online",
    description: "Play 36 holes across three gardens. Drag back to aim and set your power, then try Expert without the guide.",
    desktop: "Drag from the ball or use the arrow keys to aim and set power. Press Enter to putt.",
    touch: "Touch the ball, pull away from the cup and release. Slide back to the ball to cancel.",
    heading: "Practice a bank shot",
    tip: "For a cup on the right, pull left. Pull farther to carry the ball across sand. In this single-player course, finish all 18 Adventure holes to unlock 18 Expert holes. Only the launch arrow remains, so study how the ball rebounds while you still have the guide.",
  },
  "reactor-td": {
    title: "REACTOR TD – A Tower Defense Game Where You Shape the Path",
    description: "Build towers and drag fences to reroute the swarm. Defend the golden seed across three gardens, including a two-path siege.",
    desktop: "Click a tower and a patch of grass to build. Drag fences to bend the trail. Press Space to pause.",
    touch: "Tap a tower, then its site. Drag across the grid to place fences. Tap a built tower to upgrade it.",
    heading: "Defend both paths in Swarm Assault",
    tip: "In the third garden, bend one trail toward the other at the junction. Check that both routes cross the same tower’s range. If one side draws all its fire, give the other a second tower. Wet insects conduct chain lightning. Hit them with ice instead to freeze them in range.",
  },
  glowtail: {
    title: "GLOWTAIL – Multiplayer Snake with Private Rooms",
    description: "Start solo or invite friends to a private snake arena. Dodge rivals and use a short burst of speed to escape.",
    desktop: "Steer with the pointer or arrow keys. Hold Space or the mouse button to boost. You can cross your own trail.",
    touch: "Drag to steer and hold Boost to slip past rivals. Release it to recharge before the next tight turn.",
    heading: "Invite friends to a private arena",
    tip: "Open Friends Room and choose Endless Survival or Timed Arena to host. Use Copy invite or share the six-character code. Friends open Friends Room, enter the code and press Join. Once everyone is in, the host selects Start match. Guests can play Solo and join friends online. Private matches don’t count toward global rankings.",
  },
  hopscape: {
    title: "HOPSCAPE – Frog Jumping Game with 24 Levels",
    description: "Hold to charge and release to jump. Guide Lantern Frog through three moonlit worlds or chase a high score in Endless.",
    desktop: "Hold Space or the mouse button to charge. Release to jump toward the next platform.",
    touch: "Press and hold inside the game, then lift your finger to jump. A shorter hold makes a shorter hop.",
    heading: "Land in the gold band",
    tip: "The next platform sets your direction. Watch the gap and adjust the charge for distance. If you overshoot a short gap, release a little earlier on the next attempt. Aim for the gold band to earn a Perfect.",
  },
  "little-harbor": {
    title: "Little Harbor – Port Management Game",
    description: "Turn a fishing village into a working port. Schedule ships, trade cargo and expand to four berths in Cedar Bay.",
    desktop: "Choose a contract in Trade, schedule a ship in Fleet and click a compatible berth. Escape opens the menu.",
    touch: "Tap Fleet to assign a waiting ship. Check Stores for space and use the speed controls to pause while planning.",
    heading: "Invest after the first shipment",
    tip: "Watch the last crate move before checking the Ledger. If storage is full, sell goods you already have. If ships are waiting on a busy quay, look in Works for the next berth. The fourth berth becomes available as you expand into Grand Harbor.",
  },
  updraft: {
    title: "UPDRAFT – A Gliding Platformer with 12 Levels",
    description: "Jump into a rising current, glide across gaps and adjust for crosswinds on 12 sky routes.",
    desktop: "Move with A and D or the arrow keys. Press Space to jump and keep holding to open the glider.",
    touch: "Hold a direction on the left and press Jump / Glide. Release the button to fold the canopy.",
    heading: "Use the wind to land",
    tip: "Jump from the edge of the island into rising air. Let the current lift the canopy, then steer against the crosswind before you reach the ledge. Fold the glider to drop onto the island and walk to its beacon.",
  },
  "prism-relay": {
    title: "Prism Relay – Light Reflection Puzzles with Mirrors",
    description: "Rotate mirrors and split light with prisms. Guide the right colors to each receiver in 24 puzzles.",
    desktop: "Click a mirror to turn it 90°. You can also focus a mirror with Tab and press Enter or Space.",
    touch: "Tap a mirror once for a quarter-turn. Follow the new beam before changing the next mirror.",
    heading: "Trace a single reflection",
    tip: "Follow a rightward beam to its first mirror. If the light goes down, turn that mirror once to send it up. At a prism, cyan continues straight and amber turns left relative to the incoming beam. Work back from a dark receiver to find which branch needs a turn.",
  },
};
