---------------------------- MODULE ResourceRankingDeterminism ----------------------------
(*
  Which three resource cards a stop of the report shows.

  Modelled from:
    app/js/recommend.js   eligible() (line 137: published, with a link), strandsOf()
                          (line 150), stageFor (line 18) and adjacentStages (line 294),
                          STAGE_BOOST = 0.1 (line 214) and its map
                          "own stage 1, the neighbour adjacentStages lists first 0.5,
                          anything else 0" (line 432), impactMatches (line 306),
                          themeRank (line 325), sizeRank (line 433), the gap order
                          "impact, theme, size, cosine + STAGE_BOOST * stage, tail"
                          (lines 492-506), the "first candidate not already picked"
                          guard (line 508), the DUPLICATE = 0.92 cosine rule
                          (lines 509-516) and max = 3 (line 417).
    app/js/pathfinder.js  scores() (line 295): the stage a respondent is scored into is
                          what the recommendation is filtered and boosted on.

  Similarity is kept in scaled integers - a cosine of 0.60 is 60, and STAGE_BOOST is 10
  with half of it 5 - so the arithmetic is exact and both checkers see the same numbers
  the JavaScript compares. Ties are left nondeterministic here: recommend() breaks them in
  compareTail (primary strand, link, category, name), which is a total order in the code
  and an arbitrary choice among equal ranks in the model. The DUPLICATE = 0.92 near-repeat
  rule (lines 509-516) collapses to exact identity: one resource per vector, so a card
  within 0.92 of one already picked is that same card.

  The two bugs:

    EnforceImpactFilter = FALSE - impact is a SORT key in recommend(), not a filter:
        line 493 pushes an impact mismatch down the order but keeps the candidate in it.
        A stop whose impact-matched resources are too few therefore shows a card that was
        made for the other side of the ecosystem, and a resource labelled for neither role
        can lead the order outright: AllPicksImpactEligible.

    DeduplicatePicks = FALSE - line 508's "not already picked" guard is what keeps the
        same resource off the stop twice when every gap in the pool points at it, so
        without it two identical cards are rendered: NoDuplicatePicks.
*)

EXTENDS Integers, FiniteSets, Sequences

CONSTANT EnforceImpactFilter (* TRUE = the fixed model, FALSE = impact used as a sort key *)
CONSTANT DeduplicatePicks    (* TRUE = the fixed model, FALSE = a card may repeat *)
CONSTANT MaxPicks            (* how many cards a stop shows *)
CONSTANT MaxReranks          (* how often the stop is ranked again during the visit. The
                                report can only be guaranteed to be produced if the seat
                                does not change its answer forever, so the re-ranking -
                                which wipes the picks and starts the order over - is capped,
                                exactly as Back is capped in AdaptiveJourneyRouting. *)

Stages == {"early", "developing", "advanced"}
Impacts == {"participant", "system", "both"}
NoImpact == "none"

(* The stop being rendered. Two of the six, so both the empty and the crowded case show
   up in the state space. *)
Strands == {"learning", "business"}

ResIds == 1..4

VARIABLES stop, stage, impact, picks, done, reranks

(* picks   : the cards the stop shows, in the order they are rendered
   reranks : how often the stop has been ranked again, capped by MaxReranks *)
vars == <<stop, stage, impact, picks, done, reranks>>

(* One entry of data/resources.json through the normaliser: its strand, the impact
   levels it is labelled for, its stage, its cosine to this respondent's gap, and whether
   it may be recommended at all. r4 carries no impact label, so it fits neither role; it
   is the most similar resource in its strand, which is what the missing filter shows. *)
ResOf == [i \in ResIds |->
  [ strand |-> IF i <= 2 THEN "learning" ELSE "business",
    impact |-> IF i = 1 THEN "system"
               ELSE IF i = 2 THEN "participant"
               ELSE IF i = 3 THEN "system"
               ELSE NoImpact,
    stage  |-> IF i = 4 THEN "advanced" ELSE "developing",
    cos    |-> IF i = 1 THEN 60
               ELSE IF i = 2 THEN 60
               ELSE IF i = 3 THEN 40
               ELSE 90,
    pub    |-> TRUE ]]

(* eligible(): only a published resource with a link can be recommended. *)
InScope(i) == ResOf[i].pub /\ ResOf[i].strand = stop

(* impactMatches(): "both" takes anything with a label, and a single role takes its own. *)
ImpactOk(i) == IF impact = "both" THEN ResOf[i].impact # NoImpact ELSE ResOf[i].impact = impact

(* adjacentStages(): for every stage the neighbour that is worth half the boost is the
   one its list names first - developing for the endpoints, early for developing. *)
Adjacent(a, b) ==
  IF b = "developing" THEN a = "early"
  ELSE IF b = "early" THEN a = "developing"
  ELSE a = "developing"

(* STAGE_BOOST in the same 0..100 scale as the cosine: 10 for the respondent's own stage,
   5 for the neighbour adjacentStages lists first, nothing for a far stage. *)
Boost(i) ==
  IF ResOf[i].stage = stage THEN 10
  ELSE IF Adjacent(ResOf[i].stage, stage) THEN 5
  ELSE 0

(* The order's last key: cosine plus the stage boost, exactly as lines 502-503 add them.
   Impact, theme and size rank are coarser keys above it; this library puts one resource
   per (theme, size), so they order nothing and are left out. *)
RankOf(i) == ResOf[i].cos + Boost(i)

(* The candidates for this stop. The fixed model drops the ones the respondent's impact
   level does not fit, which is what the shipped code means to do and does not. *)
Cand == {i \in ResIds : InScope(i) /\ (EnforceImpactFilter => ImpactOk(i))}

Init ==
  /\ stop = "learning"
  /\ stage = "developing"
  /\ impact = "participant"
  /\ picks = <<>>
  /\ done = FALSE
  /\ reranks = 0

Picked == {x \in ResIds : \E i \in DOMAIN picks : picks[i] = x}

(* A new seat answer, a back to the rail, or a re-answer of the strand: the stage and the
   impact level change and the stop is ranked again. *)
SetProfile(sp, st, im) ==
  /\ sp \in Strands
  /\ st \in Stages
  /\ im \in Impacts
  /\ reranks < MaxReranks
  /\ (sp # stop \/ st # stage \/ im # impact)
  /\ stop' = sp
  /\ stage' = st
  /\ impact' = im
  /\ picks' = <<>>
  /\ done' = FALSE
  /\ reranks' = reranks + 1

(* One pick: the best-ranked candidate that is not already on the stop. *)
PickOne(i) ==
  /\ ~done
  /\ Len(picks) < MaxPicks
  /\ i \in Cand
  /\ (DeduplicatePicks => i \notin Picked)
  /\ \A j \in Cand \ Picked : RankOf(j) <= RankOf(i)
  /\ picks' = Append(picks, i)
  /\ UNCHANGED <<stop, stage, impact, done, reranks>>

Pick == \E i \in ResIds : PickOne(i)

(* The stop is full, or there is nothing left to show. *)
Finalize ==
  /\ ~done
  /\ (Len(picks) = MaxPicks \/ Picked = Cand)
  /\ done' = TRUE
  /\ UNCHANGED <<stop, stage, impact, picks, reranks>>

Next ==
  \/ Pick
  \/ Finalize
  \/ \E sp \in Strands, st \in Stages, im \in Impacts : SetProfile(sp, st, im)

(* --- Safety --- *)

TypeOK ==
  /\ stop \in Strands
  /\ stage \in Stages
  /\ impact \in Impacts
  /\ picks \in Seq(ResIds)
  /\ done \in BOOLEAN
  /\ reranks \in 0..MaxReranks

(* Every card shown is one this respondent's impact level is entitled to see. *)
AllPicksImpactEligible == \A i \in Picked : ImpactOk(i)

(* And a published resource of this stop, never another stop's or an unpublished one. *)
AllPicksInScope == \A i \in Picked : InScope(i)

(* The same resource twice on one stop is the duplicate card the guard at line 508 is for. *)
NoDuplicatePicks ==
  \A i \in DOMAIN picks : \A j \in DOMAIN picks : i # j => picks[i] # picks[j]

(* Between one and MaxPicks cards once the stop is rendered. *)
PickCountBounded ==
  /\ Len(picks) <= MaxPicks
  /\ done /\ Cand # {} => Len(picks) # 0

(* Nothing unpicked outscores a card that was picked: the order is what picks, in order. *)
PicksFollowRankOrder ==
  \A i \in Picked : \A j \in Cand \ Picked : RankOf(j) <= RankOf(i)

(* --- Liveness --- *)

Sf(A) == SF_vars(A)

(* Strong fairness on both steps: a pick that stays available is taken, and a ranking whose
   pool is exhausted or whose seats are full is closed. With the rerank budget spent the
   stop cannot be wiped again, so the list the report renders is always produced. *)
Fair ==
  /\ Sf(Pick)
  /\ Sf(Finalize)

Spec == Init /\ [][Next]_vars /\ Fair

(* The stop is never left without its cards: a ranking always finishes. *)
RanksAreProduced == []<>(done)

Property == RanksAreProduced

================================================================================
