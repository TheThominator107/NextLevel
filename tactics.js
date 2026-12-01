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
  },
  "9v9": {
    "3-2-3": [GK, ...row(77, ["LB", "CB", "RB"], 20, 80), ...row(58, ["CM", "CM"], 36, 64), ...row(38, ["LW", "ST", "RW"])],
    "3-3-2": [GK, ...row(77, ["LB", "CB", "RB"], 20, 80), ...row(56, ["LM", "CM", "RM"]), ...row(37, ["ST", "ST"], 36, 64)],
    "3-1-3-1": [GK, ...row(78, ["LB", "CB", "RB"], 20, 80), at("CDM", 50, 65), ...row(51, ["LM", "CAM", "RM"]), at("ST", 50, 34)],
    "4-3-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(56, ["LM", "CM", "RM"]), at("ST", 50, 36)],
  },
  "11v11": {
    "4-3-3": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CDM", 50, 64), ...row(54, ["CM", "CM"], 32, 68), ...row(36, ["LW", "ST", "RW"], 16, 84)],
    "4-4-2": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(56, ["LM", "CM", "CM", "RM"]), ...row(37, ["ST", "ST"], 38, 62)],
    "4-2-3-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(63, ["CDM", "CDM"], 38, 62), at("LW", 16, 46), at("CAM", 50, 48), at("RW", 84, 46), at("ST", 50, 33)],
    "4-1-4-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CDM", 50, 65), ...row(51, ["LM", "CM", "CM", "RM"]), at("ST", 50, 34)],
    "3-5-2": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), at("LWB", 10, 58), at("CM", 33, 56), at("CDM", 50, 64), at("CM", 67, 56), at("RWB", 90, 58), ...row(37, ["ST", "ST"], 38, 62)],
    "3-4-3": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), ...row(58, ["LWB", "CM", "CM", "RWB"], 10, 90), ...row(37, ["LW", "ST", "RW"], 16, 84)],
  },
};
export const DEFAULT_FORMATION = {"7v7": "2-3-1", "9v9": "3-2-3", "11v11": "4-3-3"};

/* ---------- what each position does ----------
   Based on Total Football (Rinus Michels) and the positional play taught at the Ajax and
   Barcelona academies (Johan Cruyff): triangles, finding the free man, third-man runs,
   the pivot, the false nine, rotations, a high line and winning the ball back fast.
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
    advanced: {goal: "Organize the team's positional play as the pivot (Cruyff's number 4).",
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
  s += `<g class="tac-arrows">${(b.arrows || []).map((a, i) => {
    const col = a.kind === "pass" ? "#fff" : a.kind === "opp" ? "#9cc0ff" : "#ffb38a";
    return `<line data-arrow="${i}" x1="${px(a.x1)}" y1="${py(a.y1)}" x2="${px(a.x2)}" y2="${py(a.y2)}" stroke="${col}" stroke-width=".7" stroke-linecap="round"${a.kind === "pass" ? ` stroke-dasharray="1.6 1.1"` : ""} marker-end="url(#${u}-${a.kind === "pass" ? "pass" : a.kind === "opp" ? "opp" : "run"})"/>`;
  }).join("")}</g><line class="tac-draft" x1="0" y1="0" x2="0" y2="0" stroke="#fff" stroke-width=".7" stroke-linecap="round" visibility="hidden"/>`;
  const shirt = (side, p, i) => {
    const on = sel && sel.side === side && sel.i === i, fill = side === "home" ? ORANGE : BLUE;
    const who = side === "home" ? "Orange" : "Blue";
    const label = `${who} ${p.pos}${p.name ? `, ${p.name}` : ""}`;
    return `<g class="tac-p${on ? " on" : ""}" data-side="${side}" data-i="${i}" transform="translate(${px(p.x)} ${py(p.y)})" tabindex="0" role="button" aria-pressed="${on}" aria-label="${escX(label)}">
      <circle r="5.2" fill="transparent"/>${on ? `<circle r="4.9" fill="none" stroke="#f2c81e" stroke-width=".7"/>` : ""}
      <path d="${SHIRT}" fill="${fill}" stroke="#fff" stroke-width=".35" stroke-linejoin="round"/>
      <text y=".75" text-anchor="middle" font-size="${p.pos.length > 2 ? 1.65 : 2}" font-weight="800" fill="#fff">${escX(p.pos)}</text>
      ${p.name ? `<text y="5.6" text-anchor="middle" font-size="1.75" font-weight="700" fill="#fff" stroke="#123" stroke-width=".55" paint-order="stroke" translate="no">${escX(p.name)}</text>` : ""}
    </g>`;
  };
  s += (b.away || []).map((p, i) => shirt("away", p, i)).join("");
  s += (b.home || []).map((p, i) => shirt("home", p, i)).join("");
  if(b.ball) s += `<g class="tac-p tac-ball" data-side="ball" data-i="0" transform="translate(${px(b.ball.x)} ${py(b.ball.y)})" tabindex="0" role="button" aria-label="Ball"><circle r="3.2" fill="transparent"/><circle r="1.4" fill="#fff" stroke="#123" stroke-width=".3"/><path d="M0 -.6 L.57 -.18 L.35 .49 L-.35 .49 L-.57 -.18Z" fill="#123"/></g>`;
  return `<svg class="tac-svg${opts.tool && opts.tool !== "move" ? " drawing" : ""}" id="${u}" viewBox="-4 -4 ${PW + 8} 108" role="group" aria-label="${escX(opts.label || "Tactical board")}">${s}</svg>`;
}
/* screen point -> board coordinates (0-100 both ways) */
export function boardPoint(svg, ev){
  const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return {x: Math.max(0, Math.min(100, p.x * 100 / PW)), y: Math.max(-2, Math.min(102, p.y))};
}
export const toPx = (x, y) => [px(x), py(y)];
