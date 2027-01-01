#pragma once

#include "CoreMinimal.h"
#include "CricketTypes.generated.h"

UENUM(BlueprintType)
enum class ECricketPhase : uint8
{
	WaitingForDelivery,
	BowlerRunUp,
	BallInFlight,
	ShotInPlay,
	ShotResolved,
	InningsOver
};

UENUM(BlueprintType)
enum class ECricketOutcome : uint8
{
	None,
	Dot,
	Runs,
	Bowled,
	Caught,
	Miss,
	Boundary,
	Wide
};
