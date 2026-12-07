/* NextPass: Tactics board (Training -> Tactics)
   Formations for 7v7, 9v9 and 11v11, game plans, each position's basic tasks with and
   without the ball, and the board drawing. Coordinates are 0-100 across (left to right as
   your team attacks up the page) and 0-100 down the pitch (0 = the goal you attack,
   100 = your own goal). The opponent is drawn mirrored, attacking down. */

export const FORMATS = ["7v7", "9v9", "11v11"];
export const FORMAT_NOTE = {
  "7v7": "Goalkeeper and 6 outfield players.",
  "9v9": "Goalkeeper and 8 outfield players.",
  "11v11": "Goalkeeper and 10 outfield players.",
};

/* a row of players spread evenly across the pitch */
const row = (y, codes, from = 14, to = 86) => codes.map((pos, i) => ({pos, x: codes.length === 1 ? 50 : from + (to - from) * i / (codes.length - 1), y}));
const at = (pos, x, y) => ({pos, x, y});
const GK = at("GK", 50, 94);

export const FORMATIONS = {
  "7v7": {
    "2-3-1": [GK, ...row(77, ["CB", "CB"], 32, 68), ...row(56, ["LM", "CM", "RM"]), at("ST", 50, 36)],
    "3-2-1": [GK, ...row(77, ["LB", "CB", "RB"], 18, 82), ...row(57, ["CM", "CM"], 34, 66), at("ST", 50, 36)],
    "3-1-2": [GK, ...row(77, ["LB", "CB", "RB"], 18, 82), at("CM", 50, 58), ...row(38, ["ST", "ST"], 34, 66)],
    "2-1-2-1": [GK, ...row(78, ["CB", "CB"], 32, 68), at("CDM", 50, 64), ...row(50, ["LM", "RM"], 18, 82), at("ST", 50, 34)],
    "2-2-2": [GK, ...row(77, ["CB", "CB"], 32, 68), ...row(57, ["CM", "CM"], 34, 66), ...row(37, ["ST", "ST"], 36, 64)],
    "1-3-2": [GK, at("CB", 50, 78), ...row(57, ["LM", "CM", "RM"], 16, 84), ...row(37, ["ST", "ST"], 36, 64)],
    "3-3": [GK, ...row(76, ["LB", "CB", "RB"], 20, 80), ...row(44, ["LW", "ST", "RW"], 18, 82)],
  },
  "9v9": {
    "3-2-3": [GK, ...row(77, ["LB", "CB", "RB"], 20, 80), ...row(58, ["CM", "CM"], 36, 64), ...row(38, ["LW", "ST", "RW"])],
    "3-3-2": [GK, ...row(77, ["LB", "CB", "RB"], 20, 80), ...row(56, ["LM", "CM", "RM"]), ...row(37, ["ST", "ST"], 36, 64)],
    "3-1-3-1": [GK, ...row(78, ["LB", "CB", "RB"], 20, 80), at("CDM", 50, 65), ...row(51, ["LM", "CAM", "RM"]), at("ST", 50, 34)],
    "4-3-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(56, ["LM", "CM", "RM"]), at("ST", 50, 36)],
    "2-4-2": [GK, ...row(78, ["CB", "CB"], 34, 66), ...row(56, ["LM", "CM", "CM", "RM"]), ...row(37, ["ST", "ST"], 38, 62)],
    "3-4-1": [GK, ...row(77, ["LB", "CB", "RB"], 20, 80), ...row(56, ["LM", "CM", "CM", "RM"]), at("ST", 50, 35)],
    "4-2-2": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(58, ["CM", "CM"], 36, 64), ...row(37, ["ST", "ST"], 38, 62)],
    "2-3-2-1": [GK, ...row(78, ["CB", "CB"], 34, 66), at("LM", 14, 59), at("CDM", 50, 63), at("RM", 86, 59), ...row(46, ["CAM", "CAM"], 36, 64), at("ST", 50, 33)],
  },
  "11v11": {
    "4-3-3": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CDM", 50, 64), ...row(54, ["CM", "CM"], 32, 68), ...row(36, ["LW", "ST", "RW"], 16, 84)],
    "4-4-2": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(56, ["LM", "CM", "CM", "RM"]), ...row(37, ["ST", "ST"], 38, 62)],
    "4-2-3-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(63, ["CDM", "CDM"], 38, 62), at("LW", 16, 46), at("CAM", 50, 48), at("RW", 84, 46), at("ST", 50, 33)],
    "4-1-4-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CDM", 50, 65), ...row(51, ["LM", "CM", "CM", "RM"]), at("ST", 50, 34)],
    "3-5-2": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), at("LWB", 10, 58), at("CM", 33, 56), at("CDM", 50, 64), at("CM", 67, 56), at("RWB", 90, 58), ...row(37, ["ST", "ST"], 38, 62)],
    "3-4-3": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), ...row(58, ["LWB", "CM", "CM", "RWB"], 10, 90), ...row(37, ["LW", "ST", "RW"], 16, 84)],
    "4-1-2-1-2": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CDM", 50, 65), ...row(55, ["CM", "CM"], 28, 72), at("CAM", 50, 46), ...row(33, ["ST", "ST"], 38, 62)],
    "4-2-2-2": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(63, ["CDM", "CDM"], 38, 62), ...row(47, ["CAM", "CAM"], 24, 76), ...row(33, ["ST", "ST"], 38, 62)],
    "4-3-2-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CM", 28, 58), at("CDM", 50, 63), at("CM", 72, 58), ...row(45, ["CAM", "CAM"], 36, 64), at("ST", 50, 32)],
    "4-4-1-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(57, ["LM", "CM", "CM", "RM"]), at("CF", 50, 45), at("ST", 50, 32)],
    "4-5-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("LM", 12, 51), at("CM", 32, 55), at("CDM", 50, 62), at("CM", 68, 55), at("RM", 88, 51), at("ST", 50, 34)],
    "3-4-2-1": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), ...row(59, ["LWB", "CM", "CM", "RWB"], 10, 90), ...row(45, ["CAM", "CAM"], 34, 66), at("ST", 50, 32)],
    "3-4-1-2": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), ...row(59, ["LWB", "CM", "CM", "RWB"], 10, 90), at("CAM", 50, 46), ...row(33, ["ST", "ST"], 38, 62)],
    "5-3-2": [GK, ...row(79, ["CB", "CB", "CB"], 30, 70), at("LWB", 10, 71), at("RWB", 90, 71), at("CM", 30, 56), at("CDM", 50, 62), at("CM", 70, 56), ...row(37, ["ST", "ST"], 38, 62)],
    "5-4-1": [GK, ...row(79, ["CB", "CB", "CB"], 30, 70), at("LWB", 10, 72), at("RWB", 90, 72), ...row(55, ["LM", "CM", "CM", "RM"]), at("ST", 50, 35)],
  },
};
export const DEFAULT_FORMATION = {"7v7": "2-3-1", "9v9": "3-2-3", "11v11": "4-3-3"};

/* ---------- what each position does ----------
   Modern positional play: triangles, finding the free player, third-man runs, the pivot,
   the false nine, rotations, a high line and winning the ball back fast.
   Left and right positions share one role, written so it fits either side. */
export const LEVELS = [
  {k: "beginner", label: "Beginner", text: "Basic positions and simple jobs with and without the ball."},
  {k: "intermediate", label: "Intermediate", text: "Triangles, covering teammates and pressing on a trigger."},
  {k: "advanced", label: "Advanced", text: "Rotations, overloads, the third man and the offside trap."},
];
export const ROLE_OF = {GK: "gk", CB: "cb", RB: "fb", LB: "fb", RWB: "wb", LWB: "wb", CDM: "cdm", CM: "cm", CAM: "cam", LM: "wm", RM: "wm", RW: "w", LW: "w", CF: "cf", ST: "st"};
/* groups for the game plan and tactical concepts */
export const GROUP_OF = {gk: "gk", cb: "cb", fb: "fullback", wb: "fullback", cdm: "mid", cm: "mid", cam: "mid", wm: "wide", w: "wide", cf: "front", st: "front"};

/* each level: goal (objective), ball (with the ball), noBall (without the ball), moves (movements) */
export const ROLE_TASKS = {
  gk: {
    beginner: {goal: "Keep the ball out of the goal and start attacks with simple passes.",
      ball: ["Pass or roll the ball to an open defender", "Use both feet to receive back-passes", "If no one is open, kick it long and away from your goal"],
      noBall: ["Get into your set position when the ball comes near", "Stay between the ball and the middle of the goal", "Call “Keeper!” loudly when you come for the ball"],
      moves: ["Move along your line as the ball moves across the field", "Step off your line when the ball is far away"]},
    intermediate: {goal: "Be the first attacker and the last defender: an extra outfield player.",
      ball: ["Give an angle for back-passes so the team can switch play through you", "Find the free player: the open fullback or the midfielder who drops in", "Pass into feet with pace so the receiver can turn"],
      noBall: ["Sweep behind the back line when it pushes up", "Organize the defenders with short, clear calls", "Read through balls early and come off your line to claim them"],
      moves: ["Move up to the edge of your box when your team has the ball in the other half", "Adjust your position after every pass the opponent makes"]},
    advanced: {goal: "Control the rhythm of the build-up and protect the space behind a high line.",
      ball: ["Step in between the center backs to make 3 against 2 when the opponent presses", "Break the first line of pressure with a pass into a midfielder between the lines", "Choose short build-up or a long pass to the free forward, depending on the press"],
      noBall: ["Play as a sweeper-keeper behind a high back line", "Help time the offside trap with your calls", "Start the counter-attack with a fast throw or pass as soon as you win the ball"],
      moves: ["Stand as high as the space behind your back line needs", "Recover to your goal in a straight line when the ball is lost high up the field"]},
  },
  cb: {
    beginner: {goal: "Protect the goal and pass to a teammate who is open.",
      ball: ["Move wide when your goalkeeper has the ball", "Pass to the closest open teammate", "Keep it simple: control, then pass"],
      noBall: ["Stay goal-side of the striker", "Stay close to your center back partner", "Clear the ball away from goal when you are in danger"],
      moves: ["Drop back when the ball is played over your head", "Move up with the team when the ball goes forward"]},
    intermediate: {goal: "Start attacks from the back and keep the team compact without the ball.",
      ball: ["Make the field big: wide and deep when your team builds up", "Pass forward into the defensive midfielder or a forward who drops", "Dribble into open space to pull a presser and free a teammate"],
      noBall: ["Step up together so the team stays compact from front to back", "Cover your partner when they step out to challenge", "Step in front of the striker to win the ball, not from behind"],
      moves: ["Hold the line at the same height as your partner", "Shift across with the ball as one unit"]},
    advanced: {goal: "Be a playmaker from the back and defend high as one line.",
      ball: ["Carry the ball into midfield to create an extra player", "Break lines with passes into the attacking midfielder or the striker's feet", "Switch play to the far side when the opponent crowds one side"],
      noBall: ["Lead the offside trap: step up together on the call", "Defend the space behind a high line and read through balls early", "Step into midfield to intercept, knowing a teammate covers you"],
      moves: ["Rotate with the defensive midfielder when they drop between the center backs", "Push up to the halfway line when your team attacks"]},
  },
  fb: {
    beginner: {goal: "Stop the winger on your side and help the team move the ball up the side.",
      ball: ["Stay wide by the touchline when your team has the ball", "Pass to the winger or midfielder in front of you", "Stay behind the ball so a teammate can pass back to you"],
      noBall: ["Mark the winger on your side", "Stay between the winger and your goal", "Block crosses: get your body in front of the ball"],
      moves: ["Move forward when your team has the ball", "Run back to your position when the ball is lost"]},
    intermediate: {goal: "Give width in attack and defend the wide areas as part of the back line.",
      ball: ["Overlap the winger when they have the ball and cut inside", "Make a triangle with the winger and the central midfielder", "Cross low and hard across the box"],
      noBall: ["Tuck in toward the center backs when the ball is on the far side", "Show the winger down the line, away from goal", "Track runners from midfield into your area"],
      moves: ["Overlap outside the winger or underlap inside them", "Recover with a curved run back to the line"]},
    advanced: {goal: "Be an extra midfielder or an extra attacker, wherever the space is.",
      ball: ["Move inside into midfield to create an extra player in the center", "Make 2 against 1 on the wing with the winger, then cut the ball back", "Switch play with a long diagonal pass"],
      noBall: ["Press the winger the moment they receive: that's your trigger", "Hold the offside line with the center backs", "Win the ball back within five seconds when it's lost on your side"],
      moves: ["Swap positions with the winger and midfielder on your side, and fill the space they leave", "Read the ball to decide when to step up and when to drop"]},
  },
  wb: {
    beginner: {goal: "Cover the whole side of the field: help in defense and in attack.",
      ball: ["Stay very wide by the touchline", "Pass forward to the winger or striker", "Cross the ball into the box"],
      noBall: ["Run back to join the defenders", "Mark the opponent on your side", "Block crosses from your side"],
      moves: ["Go up the line when your team has the ball", "Run back into the defense when the ball is lost"]},
    intermediate: {goal: "Give the team width so the midfielders and forwards can play inside.",
      ball: ["Hold the width so the opposing fullback has to choose who to mark", "Make a triangle with the wide center back and the central midfielder", "Arrive at the back post for crosses from the other side"],
      noBall: ["Join the defenders to make a back five when the team defends deep", "Press the opposing fullback when the ball goes wide", "Recover fast behind the ball after you attack"],
      moves: ["Push high when your team has the ball in the other half", "Drop into the back line when the ball is lost"]},
    advanced: {goal: "Create overloads wide and decide when your side attacks.",
      ball: ["Combine with the winger and midfielder to make 3 against 2 on the wing", "Attack the space behind the fullback with well-timed runs", "Move inside when the winger stays wide, so markers don't know who to follow"],
      noBall: ["Press high to keep the opponent in their own half", "Stay level with the back line so the offside trap works", "Press the ball right after your team loses it"],
      moves: ["Rotate with the winger: one wide, one inside", "Time your runs to arrive as the ball is played"]},
  },
  cdm: {
    beginner: {goal: "Protect your defenders and help move the ball from the back to the front.",
      ball: ["Show for the ball in front of the defenders", "Play simple passes to an open teammate", "Turn only when there is space behind you"],
      noBall: ["Stay in front of your defenders", "Block passes into the middle", "Win the ball and pass it forward"],
      moves: ["Move across the field with the ball", "Stay behind the ball when your team attacks"]},
    intermediate: {goal: "Link defense and attack and keep the team in balance.",
      ball: ["Check your shoulder before you receive so you know where to pass", "Switch play from one side to the other", "Find the free player between the opposing lines"],
      noBall: ["Block passes into the opposing attacking midfielder", "Win the second balls", "Cover the space when a fullback goes forward"],
      moves: ["Drop between the center backs to make a back three in the build-up", "Stay central and close to the center backs when defending"]},
    advanced: {goal: "Organize the team's positional play as the pivot.",
      ball: ["Move to wherever you create an extra player in the build-up", "Play the third-man pass: pass to one player to find another who is open", "Control the tempo: slow the game down or speed it up"],
      noBall: ["Lead the counter-press in the center of the field", "Stop counter-attacks early, before they gain speed", "Step up with the back line to keep the team compact"],
      moves: ["Rotate with the center backs and central midfielders to escape your marker", "Always give a passing angle behind the ball"]},
  },
  cm: {
    beginner: {goal: "Help in attack and defense and keep the ball moving.",
      ball: ["Find open space to receive the ball", "Pass and move", "Shoot from outside the box when you have a chance"],
      noBall: ["Get back behind the ball when it's lost", "Mark the closest opposing midfielder", "Win the ball and look forward"],
      moves: ["Move into the open spaces between opponents", "Run box to box with the play"]},
    intermediate: {goal: "Connect the lines and create triangles all over the field.",
      ball: ["Receive on the half-turn with an open body", "Make triangles with the fullback and winger on your side", "Use one-twos to get past pressure"],
      noBall: ["Press the opposing midfielder when the trigger is on", "Cover the space between your fullback and center back", "Track runners from midfield"],
      moves: ["Move into the half-space between the opposing fullback and center back", "Make late runs into the box"]},
    advanced: {goal: "Create overloads in midfield and arrive in the box at the right moment.",
      ball: ["Crowd one side to draw the opponent in, then switch play to the free side", "Play passes that break the opposing lines to the forwards", "Make third-man runs past the player who receives"],
      noBall: ["Counter-press: be the first or second player to the ball after it's lost", "Close the passing lanes into the center", "Step up with the line for the offside trap"],
      moves: ["Rotate with the attacking midfielder and the winger", "Drop to help the build-up or push into the attack, wherever you're needed"]},
  },
  cam: {
    beginner: {goal: "Create chances and help the forwards score.",
      ball: ["Find space behind the opposing midfielders", "Pass to the forwards", "Shoot when you're near the box"],
      noBall: ["Press the opponent with the ball when they're near you", "Help the midfield when the ball is lost", "Block passes to their holding midfielder"],
      moves: ["Move into the space between the opponent's midfield and defense", "Follow the forwards into the box"]},
    intermediate: {goal: "Play between the lines and make the final pass.",
      ball: ["Receive between the lines facing forward", "Play through balls behind the defense", "Use one-twos with the striker"],
      noBall: ["Lead the press on the opposing holding midfielder", "Cut the pass into the center", "Drop into midfield when the team defends deep"],
      moves: ["Find the pocket of space between the opposing lines", "Arrive late in the box for cut-backs"]},
    advanced: {goal: "Be the free player who unbalances the defense.",
      ball: ["Drop deep to create an extra player in midfield, then turn and attack", "Pull a defender out of position to create space for runners", "Choose the right moment for the final pass or the shot"],
      noBall: ["Start the counter-press as soon as the ball is lost", "Force the opponent's build-up to one side", "Be ready to launch the counter-attack when the ball is won"],
      moves: ["Swap positions with the striker and the wingers", "Move away from the ball to open passing lanes for teammates"]},
  },
  wm: {
    beginner: {goal: "Use the space on your side of the field and help your fullback defend.",
      ball: ["Stay wide to receive the ball", "Run with the ball down the side", "Cross into the box"],
      noBall: ["Track the opposing fullback back", "Help your fullback against the winger", "Stay in line with the other midfielders"],
      moves: ["Stay wide when your team has the ball", "Move inside when the ball is on the other side"]},
    intermediate: {goal: "Stretch the field in attack and keep the midfield line compact in defense.",
      ball: ["Receive on the half-turn, facing forward", "Make a triangle with the fullback and the central midfielder", "Attack the back post when the ball is on the other side"],
      noBall: ["Shift inside to stay compact with the midfield", "Press the fullback when they receive", "Double up on the winger with your fullback"],
      moves: ["Wide and high with the ball, narrow and compact without it", "Make diagonal runs behind the defense"]},
    advanced: {goal: "Create and use overloads on your side to break the opponent's shape.",
      ball: ["Pull the fullback wide to open a gap for a runner", "Combine in 3 against 2 with the fullback and central midfielder", "Switch play quickly when the opponent crowds your side"],
      noBall: ["Use the touchline as an extra defender: trap the opponent against it", "Counter-press right away when you lose the ball wide", "Be ready to sprint forward on the counter-attack"],
      moves: ["Rotate with your fullback: one wide, one inside", "Make runs from inside to outside to stretch the defense"]},
  },
  w: {
    beginner: {goal: "Beat defenders, create chances and score goals.",
      ball: ["Stay wide so you have space to dribble", "Take on your defender 1v1", "Cross or shoot"],
      noBall: ["Press the defender on your side", "Track back when your fullback needs help", "Win the ball back high up the field"],
      moves: ["Stay on your side of the field", "Run into the box when the ball is on the other side"]},
    intermediate: {goal: "Stretch the defense and create 1v1 situations.",
      ball: ["Hold the width so the middle of the field opens up", "Cut inside onto your stronger foot to shoot or pass", "Cross low or cut the ball back to the penalty spot"],
      noBall: ["Press the fullback when they receive, and block the pass inside", "Force play down the line toward the touchline", "Track the fullback's runs"],
      moves: ["Make diagonal runs behind the fullback", "Attack the back post when the ball is on the far side"]},
    advanced: {goal: "Isolate your defender and decide the game in the final third.",
      ball: ["Stay wide for a 1v1 while the team crowds the other side (overload to isolate)", "Read when to stay wide and when to move inside", "Combine with the fullback's overlap or underlap"],
      noBall: ["Lead the press with a curved run that cuts off the pass back", "Counter-press right after losing the ball", "Stay high as the outlet for the counter-attack"],
      moves: ["Swap sides with the other winger to confuse the defense", "Rotate with the striker and the attacking midfielder"]},
  },
  cf: {
    beginner: {goal: "Be the target for passes and help score goals.",
      ball: ["Show for the ball with your back to goal", "Pass to a teammate running forward", "Shoot when you get a chance"],
      noBall: ["Press the defender with the ball", "Block passes into the middle", "Chase the ball when it's lost"],
      moves: ["Move toward the ball to receive", "Get into the box when the ball is wide"]},
    intermediate: {goal: "Link the play and create space for runners.",
      ball: ["Hold the ball up and lay it off to a midfielder", "Turn when the defender gives you space", "Use one-twos with the attacking midfielder"],
      noBall: ["Block the pass into the defensive midfielder", "Press the center back on the trigger", "Force the play to one side"],
      moves: ["Drop off the defenders to receive between the lines", "Spin in behind when the defender follows you"]},
    advanced: {goal: "Play as a false nine: pull the center backs out of position.",
      ball: ["Drop into midfield to create 4 against 3 in the center", "Draw a center back with you to open space for the wingers' runs", "Arrive late in the box to finish what others create"],
      noBall: ["Start the press and lead the counter-press", "Cut off the passing lane between the center backs", "Stay alert to break on the counter-attack"],
      moves: ["Rotate with the attacking midfielder and the wingers", "Move away from the ball to drag defenders with you"]},
  },
  st: {
    beginner: {goal: "Score goals.",
      ball: ["Shoot when you have a chance", "Keep your shots low and on target", "Pass to a teammate in a better position"],
      noBall: ["Press the defenders and the goalkeeper", "Be the first defender when the ball is lost", "Stay onside"],
      moves: ["Run toward goal when a teammate has the ball", "Follow shots in for rebounds"]},
    intermediate: {goal: "Stretch the defense and finish chances.",
      ball: ["Run in behind the last defender", "Make near-post and back-post runs for crosses", "Finish with one or two touches"],
      noBall: ["Press with curved runs to cut off passing lanes", "Force the defenders to play long", "Win the ball high up the field when the press is on"],
      moves: ["Run on the shoulder of the last defender", "Check away, then sprint in behind"]},
    advanced: {goal: "Move the back line around and lead the press.",
      ball: ["Pin the center backs so midfielders can receive between the lines", "Time your runs to beat the offside trap", "Attack the space the false nine or the wingers create"],
      noBall: ["Lead the press: the team presses when you go", "Counter-press right away when the ball is lost", "Stay high as the outlet when the team defends deep"],
      moves: ["Make diagonal runs between the center back and the fullback", "Rotate with the false nine and the wingers"]},
  },
};
export function roleTasks(pos, level){
  const r = ROLE_TASKS[ROLE_OF[pos]]; if(!r) return null;
  return r[level] || r.intermediate;
}

/* the team's game plan: one choice with the ball and one without, plus tactical concepts.
   Each has one job per group: gk, cb, fullback (fullbacks and wingbacks), mid, wide, front */
export const ATTACK_STYLES = [
  {k: "build", label: "Build from the back", text: "The goalkeeper and defenders play short. Midfielders drop to receive, and the team moves the ball up through the thirds with short passes and triangles.",
    jobs: {gk: "Play short to a center back or the midfielder who drops", cb: "Split wide and look for the pass into midfield", fullback: "Push up and wide to stretch the press", mid: "Drop into gaps to receive and turn; make triangles", wide: "Hold the width to pull the opposing fullbacks wide", front: "Pin the center backs, then drop to receive when the lane opens"}},
  {k: "direct", label: "Direct play", text: "Get the ball forward early. Forwards stretch the opposing line, and midfielders arrive to win second balls.",
    jobs: {gk: "Look for the forward early with a long pass", cb: "Play into the striker's chest or the space behind", fullback: "Cover the second-ball area behind the wingers", mid: "Arrive around the forward to win second balls", wide: "Run behind the fullback for flick-ons", front: "Win the first ball or run in behind the defense"}},
  {k: "counter", label: "Counter-attack", text: "Win the ball and attack the space behind before the opponent can recover. The first pass goes forward whenever it's on, and the attack ends with a shot within a few passes.",
    jobs: {gk: "Release the ball fast with a throw or pass to the free player", cb: "Win the ball and play the first pass forward", fullback: "Sprint forward on the outside to support the attack", mid: "Carry the ball forward fast or find a runner", wide: "Sprint into the space behind as soon as the ball is won", front: "Stay high and attack the space behind the defense"}},
  {k: "wide", label: "Play through the wings", text: "Stretch the field with wingers and fullbacks. Crowd one side, then cross or cut the ball back.",
    jobs: {gk: "Distribute to the fullbacks", cb: "Play to the wide players early", fullback: "Overlap and cross", mid: "Support the 2 against 1 on the wing and arrive in the box", wide: "Beat the fullback, then cross or cut back", front: "Attack the near post and the back post"}},
];
export const DEFEND_STYLES = [
  {k: "high", label: "High press", text: "Press as soon as the ball is lost and when the opponent plays out from the back. Keep the lines close and win the ball high up the field.",
    jobs: {gk: "Stand high to sweep balls behind the line", cb: "Push up to the halfway line and squeeze the space", fullback: "Jump forward to press the opposing fullback", mid: "Mark the closest midfielder tightly", wide: "Press the fullbacks and block the pass inside", front: "Press the center backs and goalkeeper, and show them one way"}},
  {k: "mid", label: "Mid block", text: "Let the opponent have the ball in their own half. Stay compact around the halfway line and press when the ball comes into midfield.",
    jobs: {gk: "Be ready for balls played behind the line", cb: "Hold the line just outside your own third", fullback: "Stay narrow, close to the center backs", mid: "Stay compact and press when the ball enters midfield", wide: "Tuck in to make a compact midfield line", front: "Block passes into the defensive midfielder"}},
  {k: "low", label: "Low block", text: "Drop deep and protect the space in front of goal. Stay narrow and compact, and break out when the ball is won.",
    jobs: {gk: "Command the box and claim crosses", cb: "Protect the box and win headers", fullback: "Stay narrow and block crosses", mid: "Screen the defense and block shots", wide: "Track back to defend with the fullbacks", front: "Stay ready as the outlet for the counter-attack"}},
];
export const CONCEPTS = [
  {k: "overload", label: "Overloads", text: "Get more players than the opponent in one area (3 against 2, 4 against 3), draw them in, then attack, or switch to the far side where a teammate is 1v1.",
    jobs: {gk: "Join the build-up as an extra player", cb: "Carry the ball forward to add a player in midfield", fullback: "Move inside or overlap to make 2 against 1 or 3 against 2", mid: "Move to the ball side to be the extra player", wide: "On the far side, stay wide to be 1v1 after the switch", front: "Drop to the ball side or pin defenders so others are free"}},
  {k: "offside", label: "Offside trap", text: "The back line steps up together on one call so attackers are left offside. It only works with a compact, high team, pressure on the ball and a sweeper-keeper behind.",
    jobs: {gk: "Watch the line and sweep balls played behind it", cb: "The leader calls “Up!” and the whole line steps up together", fullback: "Stay level with the center backs; never drop on your own", mid: "Press the ball so the passer can't pick a clean pass behind", wide: "Press the passer so the ball can't be played over the top", front: "Put pressure on the ball to stop easy long passes"}},
  {k: "counterpress", label: "Counter-pressing", text: "When the ball is lost, the closest players press right away to win it back within about five seconds, before the opponent can escape. If it doesn't work, drop back into shape.",
    jobs: {gk: "Stand high to sweep any ball that escapes the press", cb: "Step up to squeeze the space behind the press", fullback: "Close the outlet pass on your side", mid: "The two closest players attack the ball; the others close passing lanes", wide: "Sprint inside to trap the player with the ball", front: "Press the player with the ball right away"}},
  {k: "rotate", label: "Position rotations", text: "Total Football: players swap positions during play, and whoever leaves a space has it filled by a teammate, so the team keeps its shape.",
    jobs: {gk: "Stay connected to the back line as an extra player", cb: "Step into midfield when the space is free; a midfielder covers you", fullback: "Rotate with the winger and midfielder on your side", mid: "Fill the space a teammate leaves", wide: "Swap with the fullback or the striker and keep the width", front: "Drop and let a midfielder or winger run past you"}},
  {k: "thirdman", label: "Third-man runs", text: "One player passes to a second, who lays it off first time to a third player running into space. The third player is free because the defenders are watching the ball.",
    jobs: {gk: "Pass to a defender who can find the midfielder running free", cb: "Play into a midfielder's feet while the third player runs", fullback: "Run past the winger as they receive", mid: "Lay the ball off first time, or run past the player receiving", wide: "Run in behind when the striker drops to receive", front: "Drop to receive and lay the ball off to the runner"}},
];
export function groupOf(pos){ return GROUP_OF[ROLE_OF[pos]] || "mid"; }

/* ---------- the board ---------- */
const ORANGE = "#d9572a", BLUE = "#1f5fc9";
const PW = 68;                       /* pitch drawn 68 wide by 100 long */
const px = x => (x * PW / 100).toFixed(2), py = y => Number(y).toFixed(2);
const SHIRT = "M-3 -2.3 L-1.15 -3.1 Q0 -2.2 1.15 -3.1 L3 -2.3 L3.9 -0.5 L2.4 0.15 L2.4 3.1 L-2.4 3.1 L-2.4 0.15 L-3.9 -0.5 Z";
const escX = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

export function mirror(list){ return list.map(p => ({...p, x: 100 - p.x, y: 100 - p.y})); }
/* split = both teams on the board: each team lines up in its own half, like at kick-off */
export function formationPlayers(format, name, side, split = side === "away"){
  const f = (FORMATIONS[format] || {})[name] || [];
  const half = y => y >= 90 ? 96 : 54 + (y - 33) * 33 / 45;
  const list = f.map(p => ({pos: p.pos, x: p.x, y: split ? Math.round(half(p.y) * 10) / 10 : p.y}));
  return side === "away" ? mirror(list) : list;
}

function pitchLines(){
  const L = `stroke="#fff" stroke-opacity=".8" stroke-width=".35" fill="none"`;
  const box = (top, w, d) => `<rect x="${(PW - w) / 2}" y="${top ? 0 : 100 - d}" width="${w}" height="${d}" ${L}/>`;
  let s = `<rect x="-4" y="-4" width="${PW + 8}" height="108" rx="2" fill="#2f8a4a"/>`;
  for(let i = 0; i < 10; i++) if(i % 2) s += `<rect x="0" y="${i * 10}" width="${PW}" height="10" fill="#fff" fill-opacity=".05"/>`;
  s += `<rect x="0" y="0" width="${PW}" height="100" ${L}/><line x1="0" y1="50" x2="${PW}" y2="50" ${L}/>`;
  s += `<circle cx="${PW / 2}" cy="50" r="8.7" ${L}/><circle cx="${PW / 2}" cy="50" r=".5" fill="#fff" fill-opacity=".8"/>`;
  s += box(true, 40.3, 15.7) + box(false, 40.3, 15.7) + box(true, 18.3, 5.2) + box(false, 18.3, 5.2);
  s += `<circle cx="${PW / 2}" cy="10.5" r=".45" fill="#fff" fill-opacity=".8"/><circle cx="${PW / 2}" cy="89.5" r=".45" fill="#fff" fill-opacity=".8"/>`;
  s += `<path d="M${PW / 2 - 7.3} 15.7 A8.7 8.7 0 0 0 ${PW / 2 + 7.3} 15.7" ${L}/><path d="M${PW / 2 - 7.3} 84.3 A8.7 8.7 0 0 1 ${PW / 2 + 7.3} 84.3" ${L}/>`;
  s += `<rect x="${PW / 2 - 3.7}" y="-1.6" width="7.4" height="1.6" fill="#fff" fill-opacity=".5"/><rect x="${PW / 2 - 3.7}" y="100" width="7.4" height="1.6" fill="#fff" fill-opacity=".5"/>`;
  return s;
}

/* b = {home:[{pos,x,y,name}], away:[...], arrows:[{kind,x1,y1,x2,y2}], ball:{x,y}|null}; sel = {side, i} */
export function boardSvg(b, sel, opts = {}){
  const u = opts.id || "tac-board";
  const marker = (id, col) => `<marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${col}"/></marker>`;
  let s = `<defs>${marker(u + "-run", "#ffb38a")}${marker(u + "-pass", "#fff")}${marker(u + "-opp", "#9cc0ff")}</defs>` + pitchLines();
  const everyone = [...(b.home || []), ...(b.away || [])];
  s += `<g class="tac-arrows">${(b.arrows || []).map((a0, i) => {
    const a = {...a0}, c = routeAround(everyone, a0.x1, a0.y1, a0.x2, a0.y2);
    [a.x1, a.y1] = trimAtJersey(everyone, a0.x1, a0.y1, c ? c.x : a0.x2, c ? c.y : a0.y2); [a.x2, a.y2] = trimAtJersey(everyone, a0.x2, a0.y2, c ? c.x : a0.x1, c ? c.y : a0.y1, JGAP + 1.1);
    const col = a.kind === "pass" ? "#fff" : a.kind === "opp" ? "#9cc0ff" : "#ffb38a";
    const geo = c ? `d="M${px(a.x1)} ${py(a.y1)} Q${px(c.x)} ${py(c.y)} ${px(a.x2)} ${py(a.y2)}" fill="none"` : `x1="${px(a.x1)}" y1="${py(a.y1)}" x2="${px(a.x2)}" y2="${py(a.y2)}"`;
    const erase = opts.tool === "erase", name = (a.kind === "pass" ? "Pass" : a.kind === "opp" ? "Opposition run" : "Run") + " " + (i + 1);
    const hit = `<${c ? "path" : "line"} class="tac-hit" data-arrow="${i}" ${geo} stroke="transparent" stroke-width="3.2"${erase ? ` tabindex="0" role="button" aria-label="${name}. Press Enter to remove it."` : ` aria-hidden="true"`}/>`;
    return hit + `<${c ? "path" : "line"} class="tac-line" data-arrow="${i}" ${geo} stroke="${col}" stroke-width=".8" stroke-linecap="round"${a.kind === "pass" ? ` stroke-dasharray=".05 1.4"` : ""} marker-end="url(#${u}-${a.kind === "pass" ? "pass" : a.kind === "opp" ? "opp" : "run"})"/>`;
  }).join("")}</g><line class="tac-draft" x1="0" y1="0" x2="0" y2="0" stroke="#fff" stroke-width=".7" stroke-linecap="round" visibility="hidden"/>`;
  const shirt = (side, p, i, dimmed) => {
    const on = sel && sel.side === side && sel.i === i, fill = side === "home" ? ORANGE : BLUE;
    const who = side === "home" ? "Orange" : "Blue";
    const label = `${who} ${p.pos}${p.name ? `, ${p.name}` : ""}`;
    /* opts.still: a picture (slide thumbnails and the slideshow), so the jerseys aren't buttons */
    return `<g class="tac-p${on ? " on" : ""}${dimmed ? " dim" : ""}" data-side="${side}" data-i="${i}" transform="translate(${px(p.x)} ${py(p.y)})${opts.scale ? ` scale(${opts.scale})` : ""}"${opts.still ? "" : ` tabindex="0" role="button" aria-pressed="${on}" aria-label="${escX(label)}"`}>
      <circle r="5.2" fill="transparent"/>
      <path d="${SHIRT}" fill="${fill}" stroke="${on ? "#000" : "#fff"}" stroke-width="${on ? ".85" : ".35"}" stroke-linejoin="round"/>
      <text y=".75" text-anchor="middle" font-size="${p.pos.length > 2 ? 1.65 : 2}" font-weight="800" fill="#fff">${escX(p.pos)}</text>
      ${p.name ? `<text y="5.6" text-anchor="middle" font-size="1.75" font-weight="700" fill="#fff" stroke="#123" stroke-width=".55" paint-order="stroke" translate="no">${escX(p.name)}</text>` : ""}
    </g>`;
  };
  const demo = opts.demo || null;
  if(demo){ s = s.replace(/<g class="tac-arrows">[\s\S]*?<\/g>/, "") + demoDefs + demoSvg(demo.d, "under"); }
  /* a selected jersey (and, with a task shown, the players it involves) stays bright; the rest fade */
  const full = opts.full || null, dim = (side, i) => !!full && !full.has(side + ":" + i);
  s += (b.away || []).map((p, i) => shirt("away", p, i, dim("away", i))).join("");
  s += (b.home || []).map((p, i) => shirt("home", p, i, dim("home", i))).join("");
  if(demo) s += demoSvg(demo.d, "over");
  if(b.ball && !demo) s += `<g class="tac-p tac-ball" data-side="ball" data-i="0" transform="translate(${px(b.ball.x)} ${py(b.ball.y)})" ${opts.still || opts.fixedBall ? `aria-hidden="true"` : `tabindex="0" role="button" aria-label="Ball. Drag it, or use the arrow keys to move it."`}><circle r="3.2" fill="transparent"/><circle r="1.4" fill="#fff" stroke="#123" stroke-width=".3"/><path d="M0 -.6 L.57 -.18 L.35 .49 L-.35 .49 L-.57 -.18Z" fill="#123"/></g>`;
  return `<svg class="tac-svg${opts.tool === "erase" ? " erasing" : opts.tool && opts.tool !== "move" ? " drawing" : ""}" id="${u}" viewBox="${opts.view === "top" ? `-4 -4 ${PW + 8} 62` : opts.view === "bottom" ? `-4 42 ${PW + 8} 62` : `-4 -4 ${PW + 8} 108`}" ${opts.still && !opts.label ? `aria-hidden="true"` : `role="${opts.still ? "img" : "group"}" aria-label="${escX(opts.label || "Tactical board")}"`}>${s}</svg>`;
}
const demoMarker = (id, col) => `<marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${col}"/></marker>`;
const demoDefs = `<defs>${demoMarker("tac-demo-run", "#ff9a5c")}${demoMarker("tac-demo-move", "#ffc9a8")}${demoMarker("tac-demo-pass", "#fff")}${demoMarker("tac-demo-opp", "#9cc0ff")}</defs>`;
/* the drawing for a task, for a home or away player (the opponent is worked out mirrored) */
export function boardDemo(b, side, i, spec, defending = false){
  const team = side === "away" ? mirror(b.away || []) : (b.home || []);
  const d = demoShapes(spec, team, i, defending); if(!d) return null;
  if(side === "away") d.shapes = d.shapes.map(sh => { const m = {...sh};
    for(const [kx, ky] of [["x", "y"], ["x1", "y1"], ["x2", "y2"]]) if(kx in m){ m[kx] = 100 - m[kx]; m[ky] = 100 - m[ky]; }
    if(m.t === "zone" || m.t === "box"){ m.x = 100 - sh.x - sh.w; m.y = 100 - sh.y - sh.h; }
    if(m.t === "offline") m.y = 100 - sh.y;
    if(m.t === "backline"){ m.x1 = 100 - sh.x2; m.x2 = 100 - sh.x1; m.y = 100 - sh.y; }
    if(m.t === "tri") m.pts = sh.pts.map(([x, y]) => [100 - x, 100 - y]);
    if(m.t === "curve") m.s = -sh.s;
    return m; });
  if(side === "away") d.players = d.players.map(p => ({x: 100 - p.x, y: 100 - p.y}));
  d.timeline = demoTimeline(d, side);
  /* the opponents the task is about: the real player nearest each opponent in the drawing */
  const others = (side === "away" ? b.home : b.away) || [];
  d.oppFocus = new Set();
  for(const o of d.shapes.filter(sh => sh.t === "oppdot")){
    let best = -1, bd = 1e9;
    others.forEach((p, j) => { const dd = Math.hypot((p.x - o.x) * PW / 100, p.y - o.y); if(dd < bd){ bd = dd; best = j; } });
    if(best >= 0 && bd < 12) d.oppFocus.add(best);
  }
  return {side, d};
}
/* ---------- the animation: beats played one after another ----------
   Runs and teammates' moves next to each other happen together; each pass is its own beat,
   together with the run of whoever it's played to. A player who has the ball when they
   move takes it with them. Returns [{dur, items:[{actor | ball, from, to, ctrl, lag}]}];
   each line shape gets .step, the beat in which it appears. */
const near = (a, b, r = 4.5) => Math.hypot((a.x - b.x) * PW / 100, a.y - b.y) <= r;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export function demoTimeline(d, side){
  const acts = d.shapes.filter(sh => ["run", "curve", "move", "pass"].includes(sh.t));
  const ballSh = d.shapes.find(sh => sh.t === "ball");
  const ctrlOf = sh => sh.t === "curve" ? {x: clampX((sh.x1 + sh.x2) / 2 + sh.s * Math.hypot(sh.x2 - sh.x1, sh.y2 - sh.y1) * .35), y: (sh.y1 + sh.y2) / 2} : null;
  /* a run that ends where a pass ends goes with that pass */
  const paired = new Map();
  acts.forEach((a, k) => { if(a.t !== "pass") return;
    const r = acts.find((m, n) => n !== k && m.t !== "pass" && !paired.has(m) && near({x: m.x2, y: m.y2}, {x: a.x2, y: a.y2}, 5)); if(r) paired.set(r, a); });
  const beats = [];
  let ball = ballSh ? {x: ballSh.x, y: ballSh.y} : null, holder = null;
  const atPlayer = p => d.players.findIndex(q => near(q, p, 3));
  const foot = p => ({x: clampX(p.x + 3.2), y: clampY(p.y + 3.4)});
  /* who has the ball at the start: the player it sits at the feet of */
  if(ball){ const j = d.players.findIndex(q => near(foot(q), ball, 1.5) || near(q, ball, 2)); if(j >= 0) holder = j; }
  const moveItem = (m) => {
    const item = {actor: m.actor, side, from: {x: m.x1, y: m.y1}, to: {x: m.x2, y: m.y2}, ctrl: ctrlOf(m)};
    const len = Math.hypot((m.x2 - m.x1) * PW / 100, m.y2 - m.y1);
    return {item, dur: Math.max(.7, Math.min(1.6, len * .035))};
  };
  for(const a of acts){
    if(a.t === "pass"){
      const len = Math.hypot((a.x2 - a.x1) * PW / 100, a.y2 - a.y1);
      const beat = {dur: Math.max(.6, Math.min(1.3, .35 + len * .018)), items: []};
      const from = ball && !near(ball, {x: a.x1, y: a.y1}, 6) ? {x: a.x1, y: a.y1} : (ball || {x: a.x1, y: a.y1});
      const j = atPlayer({x: a.x2, y: a.y2});
      const to = j >= 0 ? foot({x: a.x2, y: a.y2}) : {x: a.x2, y: a.y2};
      const run = [...paired.entries()].find(([, p]) => p === a);
      if(run){ const mv = moveItem(run[0]); beat.items.push(mv.item); beat.dur = Math.max(beat.dur, mv.dur); run[0].step = beats.length; }
      beat.items.push({ball: true, from, to: run ? foot({x: a.x2, y: a.y2}) : to, lag: run ? .35 : 0});
      a.step = beats.length; beats.push(beat);
      ball = run ? foot({x: a.x2, y: a.y2}) : to; holder = run ? run[0].actor : (j >= 0 ? j : null);
      continue;
    }
    if(paired.has(a)) continue;
    const last = beats[beats.length - 1];
    const beat = last && last.moves ? last : (beats.push({dur: 0, items: [], moves: true}), beats[beats.length - 1]);
    const mv = moveItem(a); beat.items.push(mv.item); beat.dur = Math.max(beat.dur, mv.dur); a.step = beats.length - 1;
    /* dribbling: the ball goes with the player who has it */
    if(ball && a.actor != null && (holder === a.actor || near(ball, foot({x: a.x1, y: a.y1}), 2.5) || near(ball, {x: a.x1, y: a.y1}, 2))){
      const to = foot({x: a.x2, y: a.y2}); beat.items.push({ball: true, from: {...ball}, to, ctrl: mv.item.ctrl ? foot(mv.item.ctrl) : null}); ball = to; holder = a.actor; }
  }
  return beats.map(b => ({dur: b.dur, items: b.items}));
}
/* where everything is at time t (seconds) */
export function demoFrame(timeline, t, gap = .2){
  const pos = new Map(), steps = [];
  let at = 0, k = 0;
  for(const b of timeline){
    const local = Math.max(0, Math.min(1, (t - at) / b.dur));
    if(t >= at) steps.push(k === 0 || t > at ? Math.min(1, (t - at) / .25) : 0);
    for(const it of b.items){
      const lag = it.lag || 0, u = ease(Math.max(0, Math.min(1, (local - lag) / (1 - lag))));
      const key = it.ball ? "ball" : it.side + ":" + it.actor;
      if(it.actor == null && !it.ball) continue;
      if(t < at){ if(!pos.has(key)) pos.set(key, {...it.from}); continue; }
      const c = it.ctrl;
      const x = c ? (1 - u) * (1 - u) * it.from.x + 2 * (1 - u) * u * c.x + u * u * it.to.x : it.from.x + (it.to.x - it.from.x) * u;
      const y = c ? (1 - u) * (1 - u) * it.from.y + 2 * (1 - u) * u * c.y + u * u * it.to.y : it.from.y + (it.to.y - it.from.y) * u;
      pos.set(key, {x, y});
    }
    at += b.dur + gap; k++;
  }
  return {pos, steps, done: t >= at};
}
export const timelineLength = (timeline, gap = .2) => timeline.reduce((a, b) => a + b.dur + gap, 0);
/* screen point -> board coordinates (0-100 both ways) */
export function boardPoint(svg, ev){
  const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return {x: Math.max(0, Math.min(100, p.x * 100 / PW)), y: Math.max(-2, Math.min(102, p.y))};
}
export const toPx = (x, y) => [px(x), py(y)];

/* ---------- showing a task on the board ----------
   Each task has a short drawing code, read relative to where the selected player and
   teammates stand right now (the team attacks up). Commands, separated by spaces:
     B@pt ball   R@pt run   C@pt curved run   M@pt>pt a teammate's move   P@pt>pt pass
     T@pt,pt triangle with the player   Z@zone shaded area   L@off|back|compact team line
     H@pt,pt highlight teammates   O@pt opponent   Q@pt>pt opponent's pass or run
     X@pt spot to win or block the ball   A@pt>pt guide line
   A point is a base with optional offsets: u/d forward/back, o/n out/in (toward the
   base's touchline / the middle), l/r left/right; e.g. fb+u12, self+o8d4, x30y70.
   Bases: self, ball, gk, cb, fb, w, mid, cdm, cam, st (add 2 for the far side: cb2, fb2,
   w2, mid2, st2), behind, box, pk, bnpost, bbpost (posts near / far from the ball), edge,
   obox, goal, ogoal, half, touch, far, hs, btw, bcb (between the center backs). */
const FIND = {gk: ["GK"], cb: ["CB"], fb: ["RB", "LB", "RWB", "LWB"], w: ["RW", "LW", "RM", "LM"], mid: ["CM", "CDM", "CAM"], cdm: ["CDM", "CM"], cam: ["CAM", "CM", "CF"], st: ["ST", "CF"]};
const STAND_IN = {gk: [50, 94], cb: [12, 77], fb: [36, 76], w: [34, 38], mid: [16, 56], cdm: [0, 64], cam: [0, 46], st: [0, 34]};
const clampX = x => Math.max(3, Math.min(97, x)), clampY = y => Math.max(2, Math.min(98, y));
const sideOf = (x, dflt) => x < 47 ? -1 : x > 53 ? 1 : dflt;

export function demoShapes(spec, team, i, defending = false){
  const P = team[i]; if(!P || !spec) return null;
  const s = sideOf(P.x, 1);
  const focus = new Set([i]), shapes = [];
  let ball = null; const clues = {o: null, p: null};
  const mate = (kind, far) => {
    const codes = FIND[kind]; if(!codes) return null;
    const want = far ? -s : s;
    const c = team.map((p, j) => ({p, j})).filter(o => o.j !== i && codes.includes(o.p.pos))
      .sort((a, b) => ((sideOf(a.p.x, want) === want ? 0 : 1) - (sideOf(b.p.x, want) === want ? 0 : 1)) || (codes.indexOf(a.p.pos) - codes.indexOf(b.p.pos)) || (Math.hypot(a.p.x - P.x, a.p.y - P.y) - Math.hypot(b.p.x - P.x, b.p.y - P.y)));
    if(c.length) return {x: c[0].p.x, y: c[0].p.y, j: c[0].j};
    const [dx, y] = STAND_IN[kind];
    return {x: 50 + want * dx, y, stand: true};
  };
  const base = (b) => {
    const m = /^x(\d+)y(\d+)$/.exec(b); if(m) return {x: +m[1], y: +m[2]};
    const far = /2$/.test(b), k = b.replace(/2$/, "");
    if(FIND[k]) return mate(k, far);
    const bx = (ball || P).x, bs = sideOf(bx, s);
    switch(b){
      case "self": return {x: P.x, y: P.y, me: true};
      case "ball": return ball ? {...ball} : {x: P.x, y: P.y};
      case "behind": return {x: P.x, y: 12};
      case "box": return {x: 50, y: 10};
      case "pk": return {x: 50, y: 11};
      case "bnpost": return {x: 50 + bs * 6, y: 6};
      case "bbpost": return {x: 50 - bs * 9, y: 7};
      case "edge": return {x: 50, y: 83};
      case "obox": return {x: 50, y: 90};
      case "goal": return {x: 50, y: 100};
      case "ogoal": return {x: 50, y: 0};
      case "half": return {x: P.x, y: 50};
      case "touch": return {x: s > 0 ? 97 : 3, y: P.y};
      case "far": return {x: s > 0 ? 12 : 88, y: P.y};
      case "hs": return {x: 50 + s * 22, y: 30};
      case "btw": return {x: Math.max(25, Math.min(75, P.x)), y: 32};
      case "bcb": { const a = mate("cb", false), c = mate("cb", true); return {x: (a.x + c.x) / 2, y: Math.max(a.y, c.y) + 4}; }
    }
    throw new Error("unknown point " + b);
  };
  const pt = (str) => {
    if(/^[udonlr]\d/.test(str)) str = "self+" + str;   /* shorthand: offsets from the player */
    const [b, off] = str.split("+");
    const p = base(b); const out = {...p};
    const src = p.j != null ? p.j : p.me ? i : null;
    if(off){
      const ps = sideOf(p.x, s);
      for(const [, d, n] of off.matchAll(/([udonlr])(\d+)/g)){
        const v = +n;
        if(d === "u") out.y -= v; else if(d === "d") out.y += v;
        else if(d === "o") out.x += ps * v; else if(d === "n") out.x -= ps * v;
        else if(d === "l") out.x -= v; else out.x += v;
      }
      delete out.j; delete out.me;
    }
    out.x = clampX(out.x); out.y = clampY(out.y); out.src = src;
    if(p.j != null && !off) focus.add(p.j);
    if(p.stand && !off) shapes.push({t: "stand", x: out.x, y: out.y});
    return out;
  };
  for(const cmd of spec.trim().split(/\s+/)){
    const [c, arg] = [cmd[0], cmd.slice(2)];
    if(cmd[1] !== "@") throw new Error("bad command " + cmd);
    if(c === "B"){ ball = pt(arg); const b0 = arg.split("+")[0]; if(!arg.includes("+") && (b0 === "self" || FIND[b0.replace(/2$/, "")])){ ball.fx = ball.x + 3.2; ball.fy = ball.y + 3.4; } continue; }
    if(c === "R" || c === "C"){ const to = pt(arg); shapes.push({t: c === "C" ? "curve" : "run", x1: P.x, y1: P.y, x2: to.x, y2: to.y, s, actor: i}); shapes.push({t: "ghost", x: to.x, y: to.y, pos: P.pos}); continue; }
    if(c === "M" || c === "P" || c === "Q" || c === "A"){ const [a, b2] = arg.split(">"); const p1 = pt(a), p2 = pt(b2);
      if(c === "P" && !clues.p) clues.p = p1;
      if(c === "M" && p1.src != null) focus.add(p1.src);
      shapes.push({t: {M: "move", P: "pass", Q: "opp", A: "guide"}[c], x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, ...(c === "M" ? {actor: p1.src} : {})}); continue; }
    if(c === "T"){ const [a, b2] = arg.split(",").map(pt); shapes.push({t: "tri", pts: [[P.x, P.y], [a.x, a.y], [b2.x, b2.y]]}); continue; }
    if(c === "H"){ arg.split(",").forEach(pt); continue; }
    if(c === "O"){ const p = pt(arg); if(!clues.o) clues.o = p; shapes.push({t: "oppdot", x: p.x, y: p.y}); continue; }
    if(c === "X"){ const p = pt(arg); shapes.push({t: "x", x: p.x, y: p.y}); continue; }
    if(c === "Z"){ shapes.push({t: "zone", ...zone(arg, P, s, team)}); continue; }
    if(c === "L"){ shapes.push(...teamLine(arg, team, focus)); continue; }
    throw new Error("unknown command " + cmd);
  }
  /* no ball in the drawing: where it most likely is at that moment */
  if(!ball){
    const near = (p, dx = 2.6, dy = 3.2) => ({x: clampX(p.x + dx), y: clampY(p.y + dy)});
    if(defending && clues.o) ball = near(clues.o, 0, 3);
    else if(clues.p) ball = {...clues.p};
    else if(defending) ball = {x: clampX(50 + (P.x - 50) * .5), y: clampY(P.y - 22)};
    else { const m = mate("mid", false); ball = m.stand ? {x: 50, y: 58} : near(m); }
  }
  shapes.push({t: "ball", x: ball.fx ?? ball.x, y: ball.fy ?? ball.y});
  return {shapes, focus, players: team.map(p => ({x: p.x, y: p.y}))};
}
function zone(k, P, s, team){
  const out = team.filter(p => p.pos !== "GK");
  const back = Math.max(...out.map(p => p.y), 60);
  switch(k){
    case "hs": return {x: s > 0 ? 64 : 22, y: 14, w: 14, h: 30};
    case "btw": return {x: 20, y: 26, w: 60, h: 14};
    case "behind": return {x: 4, y: 3, w: 92, h: 13};
    case "box": return {x: 20, y: 0, w: 60, h: 16};
    case "obox": return {x: 20, y: 84, w: 60, h: 16};
    case "wing": return {x: s > 0 ? 84 : 0, y: 15, w: 16, h: 65};
    case "fwing": return {x: s > 0 ? 0 : 84, y: 15, w: 16, h: 65};
    case "center": return {x: 30, y: 45, w: 40, h: 25};
    case "front": return {x: 25, y: 62, w: 50, h: 14};
    case "sweep": return {x: 15, y: Math.min(back + 2, 86), w: 70, h: Math.max(4, 90 - Math.min(back + 2, 86))};
    case "ahead": return {x: clampX(P.x - 10), y: clampY(P.y - 16), w: 20, h: 12};
  }
  throw new Error("unknown zone " + k);
}
function teamLine(k, team, focus){
  const out = team.map((p, j) => ({p, j})).filter(o => o.p.pos !== "GK");
  if(k === "compact"){ const xs = out.map(o => o.p.x), ys = out.map(o => o.p.y);
    return [{t: "box", x: Math.min(...xs) - 4, y: Math.min(...ys) - 5, w: Math.max(...xs) - Math.min(...xs) + 8, h: Math.max(...ys) - Math.min(...ys) + 10}]; }
  const deepest = Math.max(...out.map(o => o.p.y));
  const line = out.filter(o => o.p.y >= deepest - 8);
  line.forEach(o => focus.add(o.j));
  const y = line.reduce((a, o) => a + o.p.y, 0) / line.length;
  if(k === "back") return [{t: "backline", x1: Math.min(...line.map(o => o.p.x)), x2: Math.max(...line.map(o => o.p.x)), y}];
  if(k === "off") return [{t: "offline", y: y - 1}];
  throw new Error("unknown line " + k);
}
const UNDER = ["zone", "box", "backline", "offline", "tri", "guide", "stand"];
const SHOWN = ["run", "curve", "move", "pass", "ball"];   /* only lines, passes and where the ball is */
/* arrows never cross a jersey: a line that would is bent into a curve around the players in its way.
   Works in drawing units (x scaled by PW/100); the players a line starts or ends at aren't in its way. */
const CLEAR_X = 5.3, CLEAR_Y = 4.7;
function blockedBy(players, x1, y1, x2, y2){
  return players.filter(p => !(Math.abs(p.x - x1) < .6 && Math.abs(p.y - y1) < .6) && !(Math.abs(p.x - x2) < .6 && Math.abs(p.y - y2) < .6)
    && Math.hypot((p.x - x1) * PW / 100 / CLEAR_X, (p.y - y1) / CLEAR_Y) > .9 && Math.hypot((p.x - x2) * PW / 100 / CLEAR_X, (p.y - y2) / CLEAR_Y) > .9);
}
function clearance(obs, x1, y1, cx, cy, x2, y2){
  let worst = 1e9;
  for(let k = 1; k < 24; k++){ const t = k / 24, u = 1 - t;
    const x = u * u * x1 + 2 * u * t * cx + t * t * x2, y = u * u * y1 + 2 * u * t * cy + t * t * y2;
    for(const p of obs){ const v = Math.hypot((x - p.x) * PW / 100 / CLEAR_X, (y - p.y) / CLEAR_Y); if(v < worst) worst = v; } }
  return worst;
}
/* the control point for the line (null = straight is fine) */
export function routeAround(players, x1, y1, x2, y2, ctrl = null){
  const obs = blockedBy(players, x1, y1, x2, y2);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const start = ctrl || {x: mx, y: my};
  if(!obs.length || clearance(obs, x1, y1, start.x, start.y, x2, y2) >= 1) return ctrl;
  const dx = (x2 - x1) * PW / 100, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  let best = null, bestV = -1;
  const bases = [...(ctrl ? [start] : []), ...[.5, .35, .65, .2, .8].map(f => ({x: x1 + (x2 - x1) * f, y: y1 + (y2 - y1) * f}))];
  for(const mag of [3, 5, 7, 9, 12, 15, 19, 24, 30, 38]) for(const b of bases) for(const sg of [1, -1]){
    const cx = b.x + sg * nx * mag * 100 / PW, cy = b.y + sg * ny * mag;
    if(cx < -5 || cx > 105 || cy < -4 || cy > 104) continue;
    const v = clearance(obs, x1, y1, cx, cy, x2, y2);
    if(v >= 1) return {x: cx, y: cy};
    if(v > bestV){ bestV = v; best = {x: cx, y: cy}; }
  }
  return best;
}
/* lines start (and end) at the jersey's outline, in the direction they travel, not at its middle */
const JR_X = 3.7, JR_Y = 3.4, JGAP = .5;
function trimAtJersey(players, x, y, tx, ty, gap = JGAP){
  /* is this end of the line on a jersey? then walk it toward the other end until it's just outside */
  const k = PW / 100, inside = (p, px, py, g) => Math.hypot((px - p.x) * k / (JR_X + g), (py - p.y) / (JR_Y + g)) < 1;
  const p = players.find(q => inside(q, x, y, 0)); if(!p) return [x, y];
  const dx = (tx - x) * k, dy = ty - y, len = Math.hypot(dx, dy); if(len < 2) return [x, y];
  const ux = dx / len, uy = dy / len;
  for(let t = 0; t < len - 1.5; t += .2){ const nx = x + ux * t / k, ny = y + uy * t; if(!inside(p, nx, ny, gap)) return [nx, ny]; }
  return [x, y];
}
export function demoSvg(d, layer = "all"){
  if(!d) return "";
  const X = v => (v * PW / 100).toFixed(2), Y = v => Number(v).toFixed(2);
  const pl = d.players || [];
  const trimmed = sh => {
    if(!["run", "curve", "move", "pass"].includes(sh.t)) return sh;
    const m = {...sh};
    let c0 = sh.t === "curve" ? {x: clampX((sh.x1 + sh.x2) / 2 + sh.s * Math.hypot(sh.x2 - sh.x1, sh.y2 - sh.y1) * .35), y: (sh.y1 + sh.y2) / 2} : null;
    c0 = routeAround(pl, sh.x1, sh.y1, sh.x2, sh.y2, c0);
    if(c0) m.t = sh.t === "pass" ? "passc" : sh.t === "move" ? "movec" : "curve";
    const cx = c0 ? c0.x : null, cy = c0 ? c0.y : null;
    [m.x1, m.y1] = trimAtJersey(pl, sh.x1, sh.y1, cx ?? sh.x2, cy ?? sh.y2);
    [m.x2, m.y2] = trimAtJersey(pl, sh.x2, sh.y2, cx ?? sh.x1, cy ?? sh.y1, JGAP + 1.1);   /* room for the arrowhead */
    if(c0){ m.cx = cx; m.cy = cy; }
    return m;
  };
  const out = d.shapes.filter(sh => SHOWN.includes(sh.t) && (layer === "all" || (layer === "under") === UNDER.includes(sh.t))).map(trimmed).map(sh => {
    const Q = () => `d="M${X(sh.x1)} ${Y(sh.y1)} Q${X(sh.cx)} ${Y(sh.cy)} ${X(sh.x2)} ${Y(sh.y2)}" fill="none"`;
    const st = sh.step != null ? ` data-step="${sh.step}"` : "";
    switch(sh.t){
      case "zone": return `<rect x="${X(sh.x)}" y="${Y(sh.y)}" width="${X(sh.w)}" height="${Y(sh.h)}" rx="1" fill="#f2c81e" fill-opacity=".16" stroke="#f2c81e" stroke-opacity=".8" stroke-width=".35" stroke-dasharray="1.2 .8" class="tac-fade"/>`;
      case "box": return `<rect x="${X(sh.x)}" y="${Y(sh.y)}" width="${X(sh.w)}" height="${Y(sh.h)}" rx="2" fill="none" stroke="#f2c81e" stroke-width=".45" stroke-dasharray="1.4 .9" class="tac-fade"/>`;
      case "backline": return `<line x1="${X(sh.x1 - 3)}" y1="${Y(sh.y)}" x2="${X(sh.x2 + 3)}" y2="${Y(sh.y)}" stroke="#f2c81e" stroke-width=".6" stroke-opacity=".9" class="tac-fade"/>`;
      case "offline": return `<g class="tac-fade"><line x1="0" y1="${Y(sh.y)}" x2="${PW}" y2="${Y(sh.y)}" stroke="#f2c81e" stroke-width=".55" stroke-dasharray="1.6 1"/>${[15, 50, 85].map(x => { const c = x * PW / 100; return `<path d="M${(c - 1.1).toFixed(2)} ${Y(sh.y - 1.6)} L${c.toFixed(2)} ${Y(sh.y - 3.4)} L${(c + 1.1).toFixed(2)} ${Y(sh.y - 1.6)}" fill="none" stroke="#f2c81e" stroke-width=".5"/>`; }).join("")}</g>`;
      case "guide": return `<line x1="${X(sh.x1)}" y1="${Y(sh.y1)}" x2="${X(sh.x2)}" y2="${Y(sh.y2)}" stroke="#f2c81e" stroke-width=".35" stroke-dasharray=".9 .9" stroke-opacity=".9" class="tac-fade"/>`;
      case "tri": return `<polygon points="${sh.pts.map(([x, y]) => X(x) + "," + Y(y)).join(" ")}" fill="#f2c81e" fill-opacity=".14" stroke="#f2c81e" stroke-width=".45" stroke-linejoin="round" class="tac-fade"/>`;
      case "oppdot": return `<g class="tac-fade" transform="translate(${X(sh.x)} ${Y(sh.y)})"><circle r="2.3" fill="#1f5fc9" fill-opacity=".85" stroke="#fff" stroke-width=".35" stroke-dasharray=".8 .5"/></g>`;
      case "stand": return `<circle cx="${X(sh.x)}" cy="${Y(sh.y)}" r="2.3" fill="#d9572a" fill-opacity=".55" stroke="#fff" stroke-width=".35" stroke-dasharray=".8 .5" class="tac-fade"/>`;
      case "opp": return `<line x1="${X(sh.x1)}" y1="${Y(sh.y1)}" x2="${X(sh.x2)}" y2="${Y(sh.y2)}" stroke="#9cc0ff" stroke-width=".55" stroke-dasharray="1.2 .8" marker-end="url(#tac-demo-opp)" class="tac-fade"/>`;
      case "pass": return `<line ${st.slice(1)} x1="${X(sh.x1)}" y1="${Y(sh.y1)}" x2="${X(sh.x2)}" y2="${Y(sh.y2)}" stroke="#fff" stroke-width=".7" stroke-linecap="round" stroke-dasharray=".05 1.3" marker-end="url(#tac-demo-pass)"/>`;
      case "passc": return `<path${st} ${Q()} stroke="#fff" stroke-width=".7" stroke-linecap="round" stroke-dasharray=".05 1.3" marker-end="url(#tac-demo-pass)"/>`;
      case "movec": return `<path${st} ${Q()} stroke="#ffc9a8" stroke-width=".6" stroke-linecap="round" marker-end="url(#tac-demo-move)"/>`;
      case "move": return `<line ${st.slice(1)} x1="${X(sh.x1)}" y1="${Y(sh.y1)}" x2="${X(sh.x2)}" y2="${Y(sh.y2)}" stroke="#ffc9a8" stroke-width=".6" stroke-linecap="round" marker-end="url(#tac-demo-move)"/>`;
      case "run": return `<line ${st.slice(1)} x1="${X(sh.x1)}" y1="${Y(sh.y1)}" x2="${X(sh.x2)}" y2="${Y(sh.y2)}" stroke="#ff9a5c" stroke-width=".9" stroke-linecap="round" marker-end="url(#tac-demo-run)"/>`;
      case "curve": { const cx = sh.cx, cy = sh.cy;
        return `<path${st} d="M${X(sh.x1)} ${Y(sh.y1)} Q${X(cx)} ${Y(cy)} ${X(sh.x2)} ${Y(sh.y2)}" fill="none" stroke="#ff9a5c" stroke-width=".9" stroke-linecap="round" marker-end="url(#tac-demo-run)"/>`; }
      case "ghost": return `<path d="${SHIRT}" transform="translate(${X(sh.x)} ${Y(sh.y)})" fill="#d9572a" fill-opacity=".25" stroke="#fff" stroke-width=".35" stroke-dasharray=".8 .5" class="tac-fade tac-late"/>`;
      case "x": return `<g transform="translate(${X(sh.x)} ${Y(sh.y)})" class="tac-fade tac-late"><path d="M-1.4 -1.4 L1.4 1.4 M1.4 -1.4 L-1.4 1.4" stroke="#f2c81e" stroke-width=".7" stroke-linecap="round"/></g>`;
      case "ball": return `<g transform="translate(${X(sh.x)} ${Y(sh.y)})" class="tac-dball"><circle r="1.5" fill="#fff" stroke="#123" stroke-width=".3"/><path d="M0 -.6 L.57 -.18 L.35 .49 L-.35 .49 L-.57 -.18Z" fill="#123"/></g>`;
    }
    return "";
  });
  return `<g class="tac-demo" aria-hidden="true">${out.join("")}</g>`;
}

/* drawings for ROLE_TASKS, in the same order as the text */
export const TASK_DEMOS = {
  gk: {
    beginner: {ball: ["B@self P@self>cb H@cb", "B@cb P@cb>self H@cb", "B@self O@cb+u4 O@fb+u4 P@self>st H@st"],
      noBall: ["Q@x70y70>edge+o8 B@edge+o8 R@u2o2", "B@edge+o18 A@ball>goal R@u3o3", "Q@touch+u16>obox+u4 B@obox+u4 R@u6"],
      moves: ["B@x22y72 R@l4 A@ball>goal", "B@half R@u8"]},
    intermediate: {ball: ["B@cb P@cb>self P@self>cb2 H@cb,cb2", "B@self O@cb+u4 P@self>fb H@fb", "B@self P@self>cdm H@cdm"],
      noBall: ["B@cb+d12 L@back Q@half>cb+d12 R@u14", "B@half M@cb>cb+u6 M@cb2>cb2+u6 M@fb>fb+u6 M@fb2>fb2+u6", "B@edge+u2 Q@half+o5>edge+u2 R@u10"],
      moves: ["B@half+u15 R@u12", "Q@x78y66>x25y68 B@x25y68 R@l5 A@ball>goal"]},
    advanced: {ball: ["O@cb+u5n4 O@cb2+u5n4 M@cb>cb+o8 M@cb2>cb2+o8 R@u10 B@self", "B@self O@cb+u8 O@cb2+u8 P@self>cdm H@cdm", "B@self O@cb+u4 P@self>cb P@self>st H@cb,st"],
      noBall: ["B@cb+d12 L@back Z@sweep Q@half+u10>cb+d12 R@u20", "B@half+u5 R@u8 M@cb>cb+u8 M@cb2>cb2+u8 M@fb>fb+u8 M@fb2>fb2+u8", "B@self P@self>w M@w>w+u25 H@w"],
      moves: ["L@back B@half+u15 R@u16", "M@self+u20>self B@half+u12"]},
  },
  cb: {
    beginner: {ball: ["B@gk P@gk>self+o12d3 R@o12d3 H@gk", "B@self O@cdm+u3 P@self>fb H@fb", "B@cdm P@cdm>self P@self>fb H@cdm,fb"],
      noBall: ["O@self+u8n4 A@self+u8n4>goal R@n2", "H@cb A@self>cb R@n4", "B@self O@self+d3n6 P@self>touch+u20"],
      moves: ["B@self+d14o3 Q@half+u10>self+d14 R@d14", "B@w+u5 R@u14 M@cb>cb+u14 M@fb>fb+u14"]},
    intermediate: {ball: ["B@gk R@o14d4 M@cb>cb+o14d4 M@fb>fb+u14o4 H@gk", "B@self P@self>cdm M@st>st+d10 H@cdm,st", "B@self R@u12 Q@cdm+u8>self+u15 P@self+u12>cdm H@cdm"],
      noBall: ["L@compact R@u10 M@cb>cb+u10 M@fb>fb+u10 M@fb2>fb2+u10", "M@cb>cb+u10 O@cb+u14 R@n6d4 H@cb", "B@self+u12 O@self+u5 Q@cdm+u20>self+u4 R@u6 X@self+u5"],
      moves: ["B@half R@u6 M@cb>cb+u6", "B@x88y60 R@r8 M@cb>cb+r8 M@fb>fb+r8 M@fb2>fb2+r8"]},
    advanced: {ball: ["B@self R@u22 O@cdm+u4 H@cdm,mid", "B@self O@cdm+u6 O@mid+u6 P@self>cam H@cam", "B@self O@self+u10 O@fb+u8 O@cdm+u6o6 P@self>fb2 H@fb2"],
      noBall: ["L@off R@u8 M@cb>cb+u8 M@fb>fb+u8 M@fb2>fb2+u8", "B@self+d12o3 L@back Z@sweep Q@half+u4>self+d12 R@d10", "B@self+u17o4 O@self+u20o10 Q@self+u20o10>self+u14 R@u14 X@self+u14 M@cdm>cdm+d10"],
      moves: ["M@cdm>bcb R@o10 H@cdm", "B@st R@half"]},
  },
  fb: {
    beginner: {ball: ["B@cb P@cb>touch+u4 R@touch+u4", "B@self P@self>w H@w", "B@w P@w>self H@w"],
      noBall: ["O@self+u10 R@u5 A@self+u5>self+u10", "O@self+u8o2 A@self+u8o2>goal R@n2", "B@self+u6o4 O@self+u6o4 R@u3o2"],
      moves: ["B@mid R@u18", "M@self+u20>self B@half+u10"]},
    intermediate: {ball: ["B@w M@w>w+n10 C@w+u6o3 H@w", "B@self P@self>w P@w>mid P@mid>self", "R@touch+u52 P@touch+u52>pk"],
      noBall: ["B@far+u10 R@n12 H@cb", "O@self+u8 B@self+u8 R@u3n3 Q@self+u8>self+o9d4", "Q@mid+u10>self+n10d4 R@n8"],
      moves: ["B@w C@w+u8o3 R@w+u8n6", "B@half+u8 M@self+u22o2>self"]},
    advanced: {ball: ["B@cb R@n22u12 H@cdm,mid", "B@w O@w+u3 C@w+u10o2 P@w>w+u10o2 P@w+u10o2>pk H@w", "B@self P@self>w2 H@w2"],
      noBall: ["B@self+u14 O@self+u14 Q@self+u14n30>self+u14 R@u10 X@self+u13", "B@half+u5 R@u8 M@cb>cb+u8 M@cb2>cb2+u8", "O@w+d4 B@w+d4 R@w+d8 M@mid>w+n4d6 H@w"],
      moves: ["R@w+d6 M@w>mid+u2 M@mid>self+u4 H@w,mid", "B@half+u8 R@u8 R@d6"]},
  },
  wb: {
    beginner: {ball: ["B@mid R@touch", "B@self P@self>st H@st", "R@touch+u40 P@touch+u40>pk"],
      noBall: ["B@half+u6 R@d20 L@back", "O@self+u8 R@u4", "B@self+u4o5 O@self+u4o5 R@o3"],
      moves: ["B@cb R@touch+u25", "M@self+u26>self+d16 B@half"]},
    intermediate: {ball: ["B@mid R@touch+u10 O@self+u18n10 H@mid,st", "B@self P@self>cb P@cb>mid P@mid>self", "B@w2 M@w2>w2+u14 P@w2+u14>bbpost+d3 R@bbpost+d3"],
      noBall: ["R@d18 L@back B@half+u5", "B@self+u16 O@self+u16 Q@self+u16n30>self+u16 R@u12", "M@self+u25>self+d6 B@half"],
      moves: ["B@st R@u24", "R@d16 L@back"]},
    advanced: {ball: ["B@self P@self>w M@mid>mid+u8 P@w>mid+u8 R@u16", "O@self+u16 B@mid P@mid>self+u28 C@u28", "M@w>w+o6 R@n14u8 O@self+u12 H@w"],
      noBall: ["O@self+u26 R@u20 L@compact", "B@half+u5 R@d12", "O@self+u10 B@self+u10 R@u8"],
      moves: ["R@n12u14 M@w>w+o8 H@w", "B@mid P@mid>self+u26 R@u26"]},
  },
  cdm: {
    beginner: {ball: ["B@cb P@cb>self+d5 R@d5 H@cb", "B@self P@self>mid H@mid", "B@self Z@ahead R@u8"],
      noBall: ["L@back R@d4 H@cb,cb2", "B@self+u16o12 R@u5o3", "B@self P@self>st H@st"],
      moves: ["B@x85y55 R@r12", "B@st+d4 R@u6 A@ball>self"]},
    intermediate: {ball: ["B@cb P@cb>self Z@ahead O@self+u6o4", "B@fb P@fb>self P@self>fb2 H@fb,fb2", "B@self Z@btw M@mid>mid+u20n4 P@self>mid+u20n4 H@mid"],
      noBall: ["B@self+u14o12 O@self+d6 O@self+u14o12 Q@self+u14o12>self+d6 R@d3 X@self+d2", "B@self+u8 R@u8 O@self+u10o4", "M@fb>fb+u24 R@o16d6 H@fb"],
      moves: ["B@gk R@bcb M@cb>cb+o10 M@cb2>cb2+o10 H@cb,cb2", "L@back R@d6 H@cb,cb2"]},
    advanced: {ball: ["B@cb O@cb+u8 O@cb2+u8 R@d6o8 H@cb", "B@self P@self>st P@st>mid+u14 M@mid>mid+u14 H@st,mid", "B@self P@self>cb P@self>cam H@cb,cam"],
      noBall: ["O@self+u10 B@self+u10 R@u8 M@mid>self+u10o6", "B@self+u12 Q@self+u12>self+d4 R@u6 X@self+u7", "L@compact R@u6 M@cb>cb+u10 M@cb2>cb2+u10"],
      moves: ["O@self+u4 R@bcb M@cb>cb+u12 M@mid>self H@cb,mid", "B@mid P@mid>self+d6o4 R@d6o4 H@mid"]},
  },
  cm: {
    beginner: {ball: ["O@self+u4 B@cb P@cb>self+o8u4 R@o8u4", "B@self P@self>w R@u14 H@w", "B@self+u28n8 R@u28n8 P@self+u28n8>ogoal"],
      noBall: ["B@self+u12 M@self+u12>self+d4", "O@self+u5n2 R@u2 A@self>self+u5n2", "O@self+u4 B@self+u4 R@u3 Z@ahead"],
      moves: ["O@self+u4o8 O@self+u4n8 R@u10 B@cdm", "R@u26 R@d22"]},
    intermediate: {ball: ["B@cb P@cb>self A@self>self+u14o6", "B@self P@self>fb P@fb>w P@w>self", "O@self+u6 B@self P@self>mid R@u14 P@mid>self+u14 H@mid"],
      noBall: ["B@self+u12 O@self+u12 R@u9 Q@self+u22>self+u12", "M@fb>fb+u14 R@d16o6 H@fb,cb", "Q@self+u6>self+d20 R@d18"],
      moves: ["R@hs Z@hs", "B@w+u10 R@box+o8 H@w"]},
    advanced: {ball: ["B@self O@self+u6 O@self+u6o8 O@self+u4n8 Z@fwing P@self>w2 H@w2", "B@self O@self+u10o6 O@self+u10n6 P@self>st H@st", "B@cdm P@cdm>st P@st>self+u22 R@u22 H@cdm,st"],
      noBall: ["O@self+u8o4 B@self+u8o4 R@u7o4 M@mid>self+u10n4", "O@self+u10o14 O@self+d2n14 R@n6 X@self+u4n5", "L@off R@u6"],
      moves: ["R@w+d4n6 M@w>w+u8o2 M@mid>self+u4 H@w,mid", "R@d14 R@u20"]},
  },
  cam: {
    beginner: {ball: ["O@self+d3o8 O@self+d3n8 R@u6 Z@btw", "B@self P@self>st H@st", "B@self+u18 R@u18 P@self+u18>ogoal"],
      noBall: ["O@self+u6 B@self+u6 R@u4", "R@d12 H@mid,mid2", "B@self+u20o12 O@self+u8 O@self+u20o12 Q@self+u20o12>self+u8 R@u3 X@self+u4"],
      moves: ["R@btw Z@btw", "B@w+u12 M@st>st+u20 R@box"]},
    intermediate: {ball: ["Z@btw B@cdm P@cdm>btw R@btw", "B@self M@st>st+u20o8 P@self>st+u20o8 Z@behind H@st", "B@self P@self>st R@u14 P@st>self+u14 H@st"],
      noBall: ["O@self+u10 R@u8", "O@self+u4o16 O@self+d6n4 R@o4 X@self+o5", "R@d14 L@compact"],
      moves: ["R@btw Z@btw", "B@w M@w>w+u18 P@w+u18>pk R@pk H@w"]},
    advanced: {ball: ["B@cdm P@cdm>self+d12 R@d12 M@self+d12>self+u6", "B@cdm O@self+u8 R@d8 Q@self+u8>self+d2 M@w>btw H@w", "B@self+u14 R@u14 M@st>st+u12 P@self+u14>st+u12 P@self+u14>ogoal"],
      noBall: ["O@self+u8 B@self+u8 R@u7", "O@self+u20 B@self+u20 C@u16o6 Q@self+u20>self+u18n20", "B@cdm P@cdm>self R@u20 M@w>w+u20"],
      moves: ["R@st M@st>self H@st", "B@mid R@o14 P@mid>st H@st"]},
  },
  wm: {
    beginner: {ball: ["B@cb P@cb>touch R@touch", "B@self R@u24", "B@self+u30 R@u30 P@self+u30>pk"],
      noBall: ["Q@self+u2>self+d20 R@d18", "O@fb+u4 R@fb+u7n4 H@fb", "A@self>mid H@mid,mid2 R@d3"],
      moves: ["B@mid R@touch", "B@far R@n16"]},
    intermediate: {ball: ["B@mid P@mid>self A@self>self+u16", "B@self P@self>fb P@fb>mid P@mid>self", "B@far+u40 P@far+u40>bbpost+d4 R@bbpost+d4"],
      noBall: ["R@n10 L@compact", "B@self+u14 O@self+u14 Q@self+u14n30>self+u14 R@u10", "O@fb+u4 B@fb+u4 R@fb+u6n2 H@fb"],
      moves: ["R@touch+u14 R@n12d4", "B@mid P@mid>behind+n12 R@behind+n12"]},
    advanced: {ball: ["B@fb O@self+u8 R@touch Q@self+u8>touch+u6 M@mid>self+u18n6 H@mid", "B@self P@self>mid R@u14 P@mid>self+u14 M@fb>fb+u12", "B@self O@self+u5 O@self+u4n8 P@self>w2 H@w2"],
      noBall: ["O@self+u6o8 B@self+u6o8 R@u4n2 Z@wing", "O@self+u8o4 B@self+u8o4 R@u7 M@fb>fb+u10", "B@cdm R@u30"],
      moves: ["R@n12 M@fb>fb+u18o4 H@fb", "B@mid C@touch+u20"]},
  },
  w: {
    beginner: {ball: ["B@mid R@touch Z@wing", "O@self+u6 B@self R@u14o2", "B@self+u16 R@u16 P@self+u16>pk P@self+u16>ogoal"],
      noBall: ["O@self+u10 R@u8", "O@fb+u4 R@fb+u8 H@fb", "O@self+u12 B@self+u12 R@u11"],
      moves: ["Z@wing R@touch", "B@far+u14 R@bbpost+d6"]},
    intermediate: {ball: ["R@touch Z@btw H@cam", "B@self R@n16u8 P@self+n16u8>ogoal", "B@self+u24 R@u24 P@self+u24>pk"],
      noBall: ["O@self+u8o2 C@u6n2 X@self+u6n6", "O@self+u8 B@self+u8 R@u4n3 Q@self+u8>touch+u2", "Q@self+u4o4>self+d24o4 R@d22"],
      moves: ["B@mid O@self+u6 P@mid>behind+n6 R@behind+n6", "B@far+u26 R@bbpost+d2"]},
    advanced: {ball: ["B@w2 Z@fwing O@self+u5 R@touch P@w2>touch", "R@touch R@hs", "B@self M@fb>self+u10o3 P@self>self+u10o3 H@fb"],
      noBall: ["O@self+u14n10 O@self+u14o6 C@u12n6 X@self+u14n2", "O@self+u6 B@self+u6 R@u5", "B@cb P@cb>self"],
      moves: ["R@w2 M@w2>self H@w2", "R@st M@st>cam M@cam>self H@st,cam"]},
  },
  cf: {
    beginner: {ball: ["B@cdm O@self+u2 P@cdm>self+d6 R@d6", "B@self M@cam>self+u10o8 P@self>self+u10o8 H@cam", "B@self+u14 R@u14 P@self+u14>ogoal"],
      noBall: ["O@self+u14 B@self+u14 R@u12", "O@self+u14o12 O@self+d4 R@u3o2 X@self+u4o3", "O@self+u6 B@self+u6 R@u5"],
      moves: ["B@cdm R@d10", "B@w+u14 R@box"]},
    intermediate: {ball: ["B@self O@self+u3 P@self>mid H@mid", "O@self+u10 B@self R@u8o3", "B@self P@self>cam R@u12 P@cam>self+u12 H@cam"],
      noBall: ["O@self+u16 O@self+d2 A@self+u16>self+d2 R@u6", "O@self+u16o8 R@u14o6", "B@self+u14 O@self+u14 C@u12n6 Q@self+u14>self+u14o24"],
      moves: ["B@cdm P@cdm>self+d10 R@d10", "B@cdm O@self+u4 Q@self+u4>self+d6 R@d4 C@behind"]},
    advanced: {ball: ["R@d14 H@mid,mid2,cdm O@self+d8o8 O@self+d8n8 O@self+d14", "B@cdm R@d10 Q@self+u8>self+d4 M@w>self+u14 H@w", "B@w+u16 P@w+u16>pk R@pk H@w"],
      noBall: ["O@self+u14o6 R@u12o4 M@w>w+u10", "O@self+u16o10 O@self+u16n10 R@u10 X@self+u14", "B@cdm P@cdm>self+u14 R@u14"],
      moves: ["R@cam M@cam>self M@w>self+u4o6 H@cam,w", "B@w O@self+u4 R@o12 Q@self+u4>self+u4o10"]},
  },
  st: {
    beginner: {ball: ["B@self+u16 R@u16 P@self+u16>ogoal", "B@self R@u12 P@self+u12>ogoal", "B@self R@u12 M@w>w+u12 P@self+u12>w+u12 H@w"],
      noBall: ["O@self+u16o8 O@ogoal+d4 R@u14o6", "O@self+u4 B@self+u4 R@u3", "B@cam A@self+u14o40>self+u14n40 R@u12"],
      moves: ["B@cam P@cam>self+u18 R@u18", "B@w M@w>w+u12 P@w+u12>ogoal R@u24"]},
    intermediate: {ball: ["B@cdm O@self+u8o6 O@self+u8n6 P@cdm>behind R@behind", "B@w+u26 R@bnpost+d4 R@bbpost+d4", "B@w M@w>w+u20 P@w+u20>self+u20 R@u20 P@self+u20>ogoal"],
      noBall: ["O@self+u16o10 O@self+u16n10 C@u14o8 X@self+u16", "O@self+u16 B@self+u16 R@u12 Q@self+u16>half+o30", "O@self+u18 B@self+u18 R@u16 L@compact"],
      moves: ["B@cdm O@self+u10o4 A@self+u10o40>self+u10n40 R@u8n3", "B@cdm M@self>self+d6o5 M@self+d6o5>behind P@cdm>behind"]},
    advanced: {ball: ["B@cdm P@cdm>mid+u20n6 O@self+u9o6 O@self+u9n6 R@u4 Z@btw M@mid>mid+u20n6 H@mid", "A@self+u10o40>self+u10n40 B@cdm P@cdm>behind R@behind", "M@w>w+d10n6 R@behind+o14 H@w"],
      noBall: ["O@self+u16o8 R@u14o6 M@w>w+u10 M@w2>w2+u10 M@cam>cam+u10", "O@self+u5 B@self+u5 R@u4 M@w>self+u6o6", "B@cb P@cb>self"],
      moves: ["O@self+u10o10 O@self+u10o26 R@behind+o18", "R@w+n4 M@w>self+u2 H@w"]},
  },
};
/* where the team plays each task: build (own half, building out), defend (a block in our half),
   low (a deep block), attack and press (in the opponent's half). Same order as ROLE_TASKS. */
export const TASK_PHASES = {
  gk: {beginner: {ball: ["build", "build", "build"], noBall: ["low", "low", "low"], moves: ["defend", "attack"]}, intermediate: {ball: ["build", "build", "build"], noBall: ["defend", "defend", "defend"], moves: ["attack", "defend"]}, advanced: {ball: ["build", "build", "build"], noBall: ["press", "defend", "defend"], moves: ["attack", "press"]}},
  cb: {beginner: {ball: ["build", "build", "build"], noBall: ["defend", "defend", "defend"], moves: ["defend", "build"]}, intermediate: {ball: ["build", "build", "build"], noBall: ["defend", "defend", "defend"], moves: ["defend", "defend"]}, advanced: {ball: ["build", "build", "build"], noBall: ["defend", "press", "defend"], moves: ["build", "build"]}},
  fb: {beginner: {ball: ["build", "build", "attack"], noBall: ["defend", "defend", "defend"], moves: ["build", "defend"]}, intermediate: {ball: ["attack", "attack", "attack"], noBall: ["defend", "defend", "defend"], moves: ["attack", "defend"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["defend", "defend", "press"], moves: ["attack", "defend"]}},
  wb: {beginner: {ball: ["build", "build", "attack"], noBall: ["defend", "defend", "defend"], moves: ["build", "defend"]}, intermediate: {ball: ["attack", "build", "attack"], noBall: ["low", "press", "defend"], moves: ["attack", "defend"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "press"], moves: ["attack", "attack"]}},
  cdm: {beginner: {ball: ["build", "build", "build"], noBall: ["defend", "defend", "defend"], moves: ["defend", "attack"]}, intermediate: {ball: ["build", "build", "build"], noBall: ["defend", "defend", "defend"], moves: ["build", "defend"]}, advanced: {ball: ["build", "build", "build"], noBall: ["press", "press", "defend"], moves: ["build", "attack"]}},
  cm: {beginner: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "defend"], moves: ["attack", "attack"]}, intermediate: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "defend"], moves: ["attack", "attack"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "defend"], moves: ["attack", "build"]}},
  cam: {beginner: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "press"], moves: ["attack", "attack"]}, intermediate: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "low"], moves: ["attack", "attack"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["press", "press", "defend"], moves: ["attack", "attack"]}},
  wm: {beginner: {ball: ["attack", "attack", "attack"], noBall: ["defend", "defend", "defend"], moves: ["build", "attack"]}, intermediate: {ball: ["attack", "attack", "attack"], noBall: ["defend", "press", "defend"], moves: ["build", "attack"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["defend", "press", "defend"], moves: ["attack", "attack"]}},
  w: {beginner: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "press"], moves: ["attack", "attack"]}, intermediate: {ball: ["attack", "attack", "attack"], noBall: ["press", "press", "defend"], moves: ["attack", "attack"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["press", "press", "low"], moves: ["attack", "attack"]}},
  cf: {beginner: {ball: ["attack", "attack", "attack"], noBall: ["press", "defend", "press"], moves: ["attack", "attack"]}, intermediate: {ball: ["attack", "attack", "attack"], noBall: ["defend", "press", "press"], moves: ["attack", "attack"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["press", "press", "low"], moves: ["attack", "attack"]}},
  st: {beginner: {ball: ["attack", "attack", "attack"], noBall: ["press", "press", "attack"], moves: ["attack", "attack"]}, intermediate: {ball: ["attack", "attack", "attack"], noBall: ["press", "press", "press"], moves: ["attack", "attack"]}, advanced: {ball: ["attack", "attack", "attack"], noBall: ["press", "press", "low"], moves: ["attack", "attack"]}},
};
export const JOB_PHASES = {build: "build", direct: "build", counter: "defend", wide: "attack", high: "press", mid: "defend", low: "low",
  overload: "attack", offside: "defend", counterpress: "press", rotate: "attack", thirdman: "attack"};
/* jobs that the goalkeeper and center backs do while the team builds out */
const BUILD_FOR_BACK = ["wide", "overload", "rotate", "thirdman"];
export function taskPhase(pos, level, kind, i){
  const r = TASK_PHASES[ROLE_OF[pos]]; if(!r) return "build";
  return ((r[level] || r.intermediate)[kind] || [])[i] || "build";
}
export function jobPhase(styleKey, pos){
  const g = groupOf(pos);
  if((g === "gk" || g === "cb") && BUILD_FOR_BACK.includes(styleKey)) return "build";
  return JOB_PHASES[styleKey] || "attack";
}
/* the shape of a team in each phase, in its own frame (attacking up): outfield players spread
   between front and back (0 = the goal it attacks, 100 = its own goal), goalkeeper at gk */
const SHAPES = {
  build: {front: 42, back: 82, gk: 94, width: 1.05},
  defend: {front: 48, back: 78, gk: 95, width: .85},
  low: {front: 58, back: 86, gk: 96, width: .8},
  attack: {front: 27, back: 57, gk: 91, width: 1.05},
  press: {front: 24, back: 54, gk: 89, width: .95},
  /* the opponent's side of each phase */
  oppPress: {front: 24, back: 54, gk: 88, width: .95},
  oppDefend: {front: 50, back: 80, gk: 95, width: .85},
  oppBuild: {front: 42, back: 82, gk: 94, width: 1.05},
  oppAttack: {front: 27, back: 57, gk: 91, width: 1.05},
  oppDeep: {front: 16, back: 46, gk: 86, width: 1},
};
const OPP_OF = {build: "oppPress", attack: "oppDefend", press: "oppBuild", defend: "oppAttack", low: "oppDeep"};
function shapeTeam(list, shape){
  const out = list.filter(p => p.pos !== "GK");
  if(!out.length) return list.map(p => ({...p}));
  const ys = out.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), span = Math.max(hi - lo, 1);
  return list.map(p => p.pos === "GK" ? {...p, y: shape.gk}
    : {...p, x: Math.max(4, Math.min(96, 50 + (p.x - 50) * shape.width)), y: hi - lo < 1 ? (shape.front + shape.back) / 2 : shape.front + (p.y - lo) / span * (shape.back - shape.front)});
}
/* both teams where they'd be for a task in this phase */
export function phaseScene(b, phase){
  const S0 = SHAPES[phase] || SHAPES.build;
  const home = shapeTeam(b.home || [], S0);
  const away = (b.away || []).length ? mirror(shapeTeam(mirror(b.away), SHAPES[OPP_OF[phase] || "oppPress"])) : [];
  return {...b, home, away};
}

/* drawings for the game plan and concept jobs, by group */
export const JOB_DEMOS = {
  build: {gk: "B@self P@self>cb H@cb,cdm", cb: "B@gk P@gk>self+o12d4 R@o12d4 H@gk", fullback: "B@cb R@u14o4 H@cb", mid: "B@cb P@cb>self+d8 R@d8 T@cb,fb", wide: "R@touch Z@wing", front: "O@self+u4o6 O@self+u4n6 B@cdm P@cdm>self+d10 R@d10"},
  direct: {gk: "B@self P@self>st H@st", cb: "B@self P@self>st H@st", fullback: "B@cb P@cb>st R@u22", mid: "B@cb P@cb>st R@st+d6", wide: "B@cb P@cb>st R@behind", front: "B@cb P@cb>self O@self+u3 R@u4"},
  counter: {gk: "B@self P@self>w M@w>w+u24 H@w", cb: "B@self P@self>st X@self H@st", fullback: "B@mid C@touch+u30", mid: "B@self R@u20 M@w>w+u20 P@self+u20>w+u20", wide: "B@cdm R@behind", front: "B@cdm P@cdm>behind R@behind"},
  wide: {gk: "B@self P@self>fb H@fb", cb: "B@self P@self>w H@w", fullback: "B@w C@w+u8o3 P@w>w+u8o3 P@w+u8o3>pk", mid: "B@w T@w,fb R@box+o8", wide: "B@self O@self+u6 R@u14 P@self+u14>pk", front: "B@w+u18 R@bnpost+d4 M@mid>bbpost+d4"},
  high: {gk: "L@back R@u14", cb: "R@half L@compact", fullback: "O@self+u24 R@u20", mid: "O@self+u6 R@u4", wide: "O@self+u12o4 C@u10 X@self+u12n6", front: "O@self+u16o8 O@ogoal+d4 C@u14o6"},
  mid: {gk: "B@half R@u6", cb: "L@back R@d4", fullback: "R@n8 H@cb", mid: "L@compact R@d6 Z@center", wide: "R@n10 L@compact", front: "O@self+u12 O@self+d10 R@d6 X@self+d2"},
  low: {gk: "B@x95y78 Q@x95y78>obox+u2 R@u4 Z@obox", cb: "Z@obox R@d10", fullback: "R@n10d8 Z@obox", mid: "R@d14 Z@front", wide: "R@d24 H@fb", front: "B@cb P@cb>self R@d4"},
  overload: {gk: "B@self R@u8 M@cb>cb+o10 H@cb", cb: "B@self R@u18 H@cdm", fullback: "B@w T@w,mid R@n10u10 O@w+u4 O@w+u6n8", mid: "B@w R@w+d4n8 O@w+u4 O@w+u5n10 H@w", wide: "B@w2 O@self+u5 R@touch Z@fwing", front: "B@w R@w+u8n10 O@self+u6"},
  offside: {gk: "L@off R@u10 Z@sweep", cb: "L@off R@u8 M@cb>cb+u8 M@fb>fb+u8 M@fb2>fb2+u8", fullback: "L@off R@u8 H@cb", mid: "O@self+u6 B@self+u6 R@u4 L@off", wide: "O@self+u8 B@self+u8 R@u6 L@off", front: "O@self+u16 B@self+u16 R@u12 L@off"},
  counterpress: {gk: "R@u16 L@back", cb: "R@u12 L@compact", fullback: "O@self+u14 R@u10 X@self+u10", mid: "O@self+u8 B@self+u8 R@u7 M@mid>self+u10o6", wide: "O@self+u4n10 B@self+u4n10 R@n9u3", front: "O@self+u6 B@self+u6 R@u5"},
  rotate: {gk: "R@u10 H@cb,cb2 L@back", cb: "R@u20 M@cdm>self H@cdm", fullback: "R@w+d4 M@w>mid M@mid>self H@w,mid", mid: "M@mid>mid+u14 R@mid H@mid", wide: "R@fb+u4 M@fb>self H@fb", front: "R@d12 M@mid>self+u4 H@mid"},
  thirdman: {gk: "B@self P@self>cb P@cb>cdm H@cb,cdm", cb: "B@self P@self>cdm M@mid>mid+u16 P@cdm>mid+u16 H@cdm,mid", fullback: "B@self P@self>w R@w+u12o2 P@w>w+u12o2 H@w", mid: "B@cb P@cb>self P@self>w H@cb,w", wide: "B@mid M@st>st+d10 P@mid>st+d10 R@behind P@st+d10>behind", front: "B@cdm R@d10 P@cdm>self+d10 P@self+d10>mid+u18 M@mid>mid+u18 H@mid"},
};
export function taskDemo(pos, level, kind, i){
  const r = TASK_DEMOS[ROLE_OF[pos]]; if(!r) return null;
  return ((r[level] || r.intermediate)[kind] || [])[i] || null;
}
export const jobDemo = (styleKey, pos) => (JOB_DEMOS[styleKey] || {})[groupOf(pos)] || null;
