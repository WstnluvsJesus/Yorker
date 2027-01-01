#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CricketBowler.generated.h"

class UProceduralMeshComponent;
class USceneComponent;

UCLASS()
class YORKERUE_API ACricketBowler : public AActor
{
	GENERATED_BODY()

public:
	ACricketBowler();

	void ResetToMark();
	void StartRunUp();
	bool HasReleased() const { return bReleased; }
	bool IsRunning() const { return bRunning; }
	FVector GetReleasePoint() const;

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USceneComponent> Root;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UProceduralMeshComponent> Body;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UProceduralMeshComponent> BowlArm;

	UPROPERTY(EditAnywhere)
	FVector MarkLocation = FVector(-900.f, 40.f, 0.f);

	UPROPERTY(EditAnywhere)
	FVector ReleaseLocation = FVector(-620.f, 20.f, 0.f);

private:
	bool bRunning = false;
	bool bReleased = false;
	float RunAlpha = 0.f;
};
