#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "CricketPlayerController.generated.h"

UCLASS()
class YORKERUE_API ACricketPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	ACricketPlayerController();

	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;

private:
	void OnSwing();
	void OnBowl();
	void OnRestart();
};
