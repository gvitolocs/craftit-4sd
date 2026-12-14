---------------------------- MODULE AdaptiveJourneyRouting ----------------------------
(*
  The adaptive router and the strand scores of the self-assessment.

  Modelled from:
    app/js/pathfinder.js   createJourney / nextScenarioId (line 165): the walk over
                           bank.slots with the forward-only cursor
                           "from = Math.max(from, i + 1)" (lines 169-173), slotChoice
                           picking the desk's question or the common one (line 124),
                           followupFor with its cap "if (used >= bank.maxFollowups)
                           return null" (lines 138-139) and its "done" set (line 143),
                           answer() (line 228), undo = replay of all but the last option
                           id (lines 270-273), and scores() (line 295):
                             out[s] = round(100 * sum(w*strength/maxStrength) / sum(w))
                           over the scored answers of that strand.
    app/data/journey.json  "maxStrength": 3, "maxFollowups": 2, "stops": the six strands.
    app/js/app.js          onAnswer/onBack and the rail's replay (lines 240-279): the
                           changing flag is what stops a second click during a fade.

  Abstraction, stated plainly: three of the six stops are modelled - learning, business
  and ethics - because the stops are isomorphic to the router and a fourth one multiplies
  the state space without reaching a new transition. Scores are kept as the real integer
  formula round(100 * mean(strength) / maxStrength), so 0..100 is the honest bound.
  Back is bounded by MaxBacks: the shipped router has no limit on it, and a visitor who
  backs forever is a visitor who never finishes, so an unbounded Back would make the
  liveness claim false for reasons that have nothing to do with the two bugs.

  The two bugs:

    ClampScores = FALSE - scores() never clamps what it rounds. It trusts the bank: an
        option whose strength is outside 0..maxStrength (a data edit in
        app/data/questions.json, which the export path does not re-check) leaves the
        strand above 100 or below 0, and the report, the stage band in stageFor and the
        CSV all carry it.

    PreventDuplicateStrandVisit = FALSE - the router is allowed to return to a slot it
        already asked. pathfinder.js forbids exactly that twice over: the forward-only
        cursor and the "done" set in followupFor. With it dropped the cursor still steps
        forward while the repeated slot answers a stop behind it, so the journey reaches
        results with a strand nobody asked: ResultsRequiresAllStrandsCompleted.
*)

EXTENDS Integers, FiniteSets

CONSTANT ClampScores                 (* TRUE = the fixed model, FALSE = unclamped scores *)
CONSTANT PreventDuplicateStrandVisit (* TRUE = forward only, FALSE = the looping router *)
CONSTANT MaxBacks                    (* how often the visitor may press Back in one visit.
                                        The journey can only be finished by someone who
                                        stops going back; the app's own bound is the
                                        visitor's patience, not the router's. *)

(* Three of the six stops, in bank order. *)
Stops == {"learning", "business", "ethics"}
NumSlots == 3
SlotIdx == 0..(NumSlots - 1)
StopAt(j) == IF j = 0 THEN "learning"
             ELSE IF j = 1 THEN "business"
             ELSE "ethics"

Results == "results"
Currents == Stops \cup {Results}

(* The seat's answer: the desk's impact level, as data/journey.json's "desks". *)
Impacts == {"participant", "system", "both"}

(* Scoring, as pathfinder.js: strengths 0..maxStrength, scaled to 0..100 by
   round(100 * strength / maxStrength) and averaged over a strand's scored answers.
   Strengths carries the two out-of-range values a bank edit can produce: the modelled
   data fault, which the fixed clamp neutralises and the shipped code does not. *)
MaxStrength == 3
Strengths == {-1, 0, 3, 4}
ScaledBound == 100
Scaled(st) == (ScaledBound * st) \div MaxStrength
Clamp(v) == IF v < 0 THEN 0 ELSE IF v > ScaledBound THEN ScaledBound ELSE v
Value(st) == IF ClampScores THEN Clamp(Scaled(st)) ELSE Scaled(st)

MaxFollowups == 2
Steps == 0..(NumSlots + MaxFollowups)
Kinds == {"none", "answer", "followup"}

VARIABLES impact, current, from, answered, followups, score, steps, kind, backs

(* impact   : the seat's impact level, which the recommendations filter on
   current  : state.current, the stop on screen (Results when the router stopped)
   from     : nextScenarioId's cursor: the next slot index the router may use
   answered : the stops with a scored entry in state.history
   followups: history entries of kind "followup" (followupFor's "used")
   score    : scores(bank, state, stops), per stop
   steps    : the length of the route, so the "14 to 16 questions" bound is checked
   kind     : what the last entry was, which is all undo needs to know
   backs    : how often Back has been pressed, capped by MaxBacks *)
vars == <<impact, current, from, answered, followups, score, steps, kind, backs>>

Init ==
  /\ impact = "participant"
  /\ current = StopAt(0)
  /\ from = 0
  /\ answered = {}
  /\ followups = 0
  /\ score = [s \in Stops |-> 0]
  /\ steps = 0
  /\ kind = "none"
  /\ backs = 0

(* The seat question, answered once at the start of the visit: it names the respondent's
   desk and so the impact level every later recommendation uses. *)
PickSeat(i) ==
  /\ steps = 0
  /\ i # impact
  /\ impact' = i
  /\ UNCHANGED <<current, from, answered, followups, score, steps, kind, backs>>

(* The router's next question, answered. Fixed: slotChoice walks forward from the cursor
   over slots that are not yet asked. Buggy: any slot may be returned to, and the cursor
   still steps forward - the stop it stepped past is never asked. *)
AskSlot(j, st) ==
  /\ current # Results
  /\ from < NumSlots
  /\ j \in SlotIdx
  /\ st \in Strengths
  /\ (PreventDuplicateStrandVisit => (j = from /\ StopAt(j) \notin answered))
  /\ LET s == StopAt(j)
         v == Value(st)
     IN  /\ score' = [score EXCEPT ![s] = v]
         /\ answered' = answered \cup {s}
         /\ from' = from + 1
         /\ steps' = steps + 1
         /\ current' = s
         /\ kind' = "answer"
         /\ UNCHANGED <<impact, followups, backs>>

(* A follow-up slotted in right after the answer that called for it, capped by
   followupFor's maxFollowups. It belongs to the same stop, so it does not move the
   cursor and the strand's score becomes the mean of the two answers. *)
Followup(st) ==
  /\ current \in Stops
  /\ current \in answered
  /\ followups < MaxFollowups
  /\ kind # "followup"
  /\ st \in Strengths
  /\ LET v == Value(st)
     IN  /\ score' = [score EXCEPT ![current] = (score[current] + v) \div 2]
         /\ followups' = followups + 1
         /\ steps' = steps + 1
         /\ kind' = "followup"
         /\ UNCHANGED <<impact, current, from, answered, backs>>

(* No slot is left to ask: nextScenarioId returns RESULTS and the report is rendered. *)
Finish ==
  /\ from = NumSlots
  /\ current # Results
  /\ current' = Results
  /\ UNCHANGED <<impact, from, answered, followups, score, steps, kind, backs>>

(* Back: undo() replays all but the last option id, so the whole route is recomputed
   rather than patched. A follow-up pops off its own strand; an answer pops off the
   route, and the visitor stands on the question before it. The stop that came off the
   route has no scored answer any more, which is what replay recomputes as null -
   "Not assessed", written here as 0. *)
GoBack ==
  /\ steps > 0
  /\ kind # "none"
  /\ backs < MaxBacks
  /\ steps' = steps - 1
  /\ backs' = backs + 1
  /\ kind' = IF kind = "followup" THEN "answer" ELSE "none"
  /\ IF kind = "followup"
     THEN /\ followups' = followups - 1
          /\ UNCHANGED <<from, answered, current, score>>
     ELSE /\ from' = from - 1
          /\ answered' = answered \ {StopAt(from - 1)}
          /\ current' = IF from > 1 THEN StopAt(from - 2) ELSE StopAt(0)
          /\ score' = [score EXCEPT ![StopAt(from - 1)] = 0]
          /\ UNCHANGED <<followups>>
  /\ UNCHANGED impact

(* A fresh visit: reload, or the report's own way back to the first question. The route
   starts over, the visitor's patience does not refill - which is the difference between
   bounding Back and pretending it cannot happen. *)
NewVisit ==
  /\ current = Results
  /\ impact' = "participant"
  /\ current' = StopAt(0)
  /\ from' = 0
  /\ answered' = {}
  /\ followups' = 0
  /\ score' = [s \in Stops |-> 0]
  /\ steps' = 0
  /\ kind' = "none"
  /\ UNCHANGED backs

Next ==
  \/ PickSeat("participant") \/ PickSeat("system") \/ PickSeat("both")
  \/ \E j \in SlotIdx, st \in Strengths : AskSlot(j, st)
  \/ \E st \in Strengths : Followup(st)
  \/ Finish
  \/ GoBack
  \/ NewVisit

(* --- Safety --- *)

TypeOK ==
  /\ impact \in Impacts
  /\ current \in Currents
  /\ from \in 0..NumSlots
  /\ answered \subseteq Stops
  /\ followups \in 0..MaxFollowups
  /\ score \in [Stops -> ((-ScaledBound)..(2 * ScaledBound))]
  /\ steps \in Steps
  /\ kind \in Kinds
  /\ backs \in 0..MaxBacks

(* scores() trusts the bank: every strand's score is a percentage. *)
ScoresWithinBounds ==
  \A s \in Stops : 0 <= score[s] /\ score[s] <= ScaledBound

(* RESULTS is only returned once the walk has an entry for every stop. *)
ResultsRequiresAllStrandsCompleted ==
  current = Results => answered = Stops

(* The route never grows past the stops plus the follow-ups the bank allows, which is the
   "Answer 14 to 16 short questions" bound of app.js at this scale. *)
StepBoundRespected == steps <= NumSlots + MaxFollowups

(* The route is exactly the cursor plus the follow-ups in it: undo and the rail's replay
   rebuild it from the option ids, never patch it. *)
RouteLengthMatchesHistory == steps = from + followups

(* A stop that has no entry has nothing to show: reportStrands prints "Not assessed". *)
UnansweredStrandNeverScored == \A s \in Stops : s \notin answered => score[s] = 0

(* --- Liveness --- *)

Wf(A) == WF_vars(A)

(* Back is fair too, so the route is never stuck on a question the visitor would rather
   leave; and because backs only grows, no fair loop can contain a Back at all. Once the
   MaxBacks budget is spent forward is the only way left, which is what makes the report
   reachable: the router always has a way to RESULTS. *)
Fair ==
  /\ Wf(\E j \in SlotIdx, st \in Strengths : AskSlot(j, st))
  /\ Wf(\E st \in Strengths : Followup(st))
  /\ Wf(Finish)
  /\ Wf(GoBack)

Spec == Init /\ [][Next]_vars /\ Fair

JourneyCompletes == []<>(current = Results)

Property == JourneyCompletes

================================================================================
