#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "CricketHUD.generated.h"

UCLASS()
class YORKERUE_API ACricketHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;
};
