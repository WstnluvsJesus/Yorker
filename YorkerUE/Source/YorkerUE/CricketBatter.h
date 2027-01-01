#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CricketBatter.generated.h"

class UStaticMeshComponent;
class USceneComponent;

UCLASS()
class YORKERUE_API ACricketBatter : public AActor
{
	GENERATED_BODY()

public:
	ACricketBatter();

	void StartSwing();
	bool IsSwinging() const { return bSwinging; }
	float GetSwingAlpha() const { return SwingAlpha; }
	bool HasHitWindow() const;

	virtual void Tick(float DeltaSeconds) override;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USceneComponent> Root;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Body;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Head;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Bat;

private:
	bool bSwinging = false;
	float SwingAlpha = 0.f;
	float SwingDuration = 0.50f;
};
