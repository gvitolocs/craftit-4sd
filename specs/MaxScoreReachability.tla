---------------------------- MODULE MaxScoreReachability ----------------------------
(*
  Formal reachability and desk-uniformity proof for scoring 100 in all six strands
  of the CRAFT-IT4SD self-assessment.

  Modelled directly from:
    app/data/journey.json   6 desks (make, business, learn, support, policy, research),
                            4 scopes (local, regional, national, european),
                            6 strands (learning, business, legislation, digital,
                            heritage, ethics), maxStrength = 3, maxFollowups = 2,
                            and the 2 strength-3 follow-ups (learning.proof and
                            business.proof) triggered along the embedded (3/3) path.
    app/js/pathfinder.js    scores() (lines 295-313):
                              out[s] = round(100 * sum(strength / maxStrength) / count)
                            across scored answers in strand s.

  Two configurations:
    MaxScoreReachability.cfg (FIXED, want pass):
      Checks across all 6 desks and all 4 scopes (24 starting profiles) that the
      16-step embedded (strength = 3) reply path completes cleanly, honors
      maxFollowups = 2, assesses every strand, and achieves 100 in all 6 strands.

    MaxScoreReachability_Buggy.cfg (BUGGY / witness check, want violation):
      Asserts the negated reachability claim NoPerfectAllSix ("no completed run can
      score 100 in all 6 strands"). The model checker refutes it with a concrete
      16-step counterexample trace, formally witnessing reachability of 100 across
      all six categories.
*)

EXTENDS Integers, FiniteSets

CONSTANT ForbidPerfectAllSix (* FALSE in FIXED config; TRUE in BUGGY reachability-witness config *)

Desks == {"make", "business", "learn", "support", "policy", "research"}
Scopes == {"local", "regional", "national", "european"}
Strands == {"learning", "business", "legislation", "digital", "heritage", "ethics"}

(* The 16 ordered steps along the pure strength=3 (embedded) journey:
   Step  1: seat (context)
   Step  2: scope (context)
   Step  3: learning.share.*        (learning,    strength=3)
   Step  4: learning.upskill        (learning,    strength=3 -> triggers followup 1)
   Step  5: learning.proof          (learning,    strength=3, followup #1)
   Step  6: business.circular.*     (business,    strength=3 -> triggers followup 2)
   Step  7: business.proof          (business,    strength=3, followup #2)
   Step  8: business.collab         (business,    strength=3)
   Step  9: legislation.hear.*      (legislation, strength=3)
   Step 10: legislation.respond     (legislation, strength=3)
   Step 11: digital.access.*        (digital,     strength=3)
   Step 12: digital.share           (digital,     strength=3)
   Step 13: heritage.source.*       (heritage,    strength=3)
   Step 14: heritage.pass           (heritage,    strength=3)
   Step 15: ethics.fair             (ethics,      strength=3)
   Step 16: ethics.inclusion        (ethics,      strength=3)
   Step 17: results (terminal) *)

StepStrand(k) ==
  IF k \in {3, 4, 5} THEN "learning"
  ELSE IF k \in {6, 7, 8} THEN "business"
  ELSE IF k \in {9, 10} THEN "legislation"
  ELSE IF k \in {11, 12} THEN "digital"
  ELSE IF k \in {13, 14} THEN "heritage"
  ELSE IF k \in {15, 16} THEN "ethics"
  ELSE "none"

IsFollowupStep(k) == k \in {5, 7}

VARIABLES
  step,       \* 1..17 (17 = completed at results)
  desk,       \* chosen desk ("none" before step 1)
  scope,      \* chosen scope ("none" before step 2)
  followups,  \* 0..2 follow-ups consumed
  strandSum,  \* [Strands -> 0..9] sum of strengths (each 0..3)
  strandCnt   \* [Strands -> 0..3] count of scored answers

vars == <<step, desk, scope, followups, strandSum, strandCnt>>

(* Exact integer score matching pathfinder.js round((sum / (cnt * 3)) * 100) *)
StrandScore(s) ==
  IF strandCnt[s] = 0 THEN -1
  ELSE ((strandSum[s] * 100) + ((strandCnt[s] * 3) \div 2)) \div (strandCnt[s] * 3)

Init ==
  /\ step = 1
  /\ desk = "none"
  /\ scope = "none"
  /\ followups = 0
  /\ strandSum = [s \in Strands |-> 0]
  /\ strandCnt = [s \in Strands |-> 0]

ChooseSeat ==
  /\ step = 1
  /\ \E d \in Desks :
       /\ desk' = d
       /\ step' = 2
       /\ UNCHANGED <<scope, followups, strandSum, strandCnt>>

ChooseScope ==
  /\ step = 2
  /\ \E sc \in Scopes :
       /\ scope' = sc
       /\ step' = 3
       /\ UNCHANGED <<desk, followups, strandSum, strandCnt>>

AnswerEmbedded ==
  /\ step >= 3
  /\ step <= 16
  /\ step' = step + 1
  /\ followups' = (IF IsFollowupStep(step) THEN followups + 1 ELSE followups)
  /\ strandSum' = [strandSum EXCEPT ![StepStrand(step)] = @ + 3]
  /\ strandCnt' = [strandCnt EXCEPT ![StepStrand(step)] = @ + 1]
  /\ UNCHANGED <<desk, scope>>

Done ==
  /\ step = 17
  /\ UNCHANGED vars

Next ==
  \/ ChooseSeat
  \/ ChooseScope
  \/ AnswerEmbedded
  \/ Done

Spec == Init /\ [][Next]_vars

(* --- Invariants --------------------------------------------------------------- *)

TypeOK ==
  /\ step \in 1..17
  /\ desk \in (Desks \union {"none"})
  /\ scope \in (Scopes \union {"none"})
  /\ followups \in 0..2
  /\ strandSum \in [Strands -> 0..9]
  /\ strandCnt \in [Strands -> 0..3]

FollowupCapHonored == followups <= 2

ScoresInRange ==
  \A s \in Strands :
    strandCnt[s] = 0 \/ (StrandScore(s) >= 0 /\ StrandScore(s) <= 100)

(* Upon completion, EVERY desk and scope scores exactly 100 in ALL 6 strands *)
AllSixStrandsReach100 ==
  (step = 17) =>
    (/\ desk \in Desks
     /\ scope \in Scopes
     /\ followups = 2
     /\ \A s \in Strands : strandCnt[s] >= 2 /\ StrandScore(s) = 100)

(* Reachability witness: when ForbidPerfectAllSix = TRUE (in _Buggy.cfg),
   the checker MUST produce a counterexample reaching 100 in all 6 strands. *)
NoPerfectAllSixWitness ==
  ForbidPerfectAllSix =>
    ~(step = 17 /\ (\A s \in Strands : StrandScore(s) = 100))

=====================================================================================
