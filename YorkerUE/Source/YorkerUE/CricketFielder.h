#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CricketFielder.generated.h"

class UProceduralMeshComponent;
class USceneComponent;

UCLASS()
class YORKERUE_API ACricketFielder : public AActor
{
	GENERATED_BODY()

public:
	ACricketFielder();

	void SetHome(const FVector& Location);
	void ResetToHome();
	void Chase(const FVector& Target, float DeltaSeconds);
	bool IsNear(const FVector& Location, float Radius) const;

	virtual void BeginPlay() override;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USceneComponent> Root;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UProceduralMeshComponent> Body;

private:
	FVector HomeLocation = FVector::ZeroVector;
	float ChaseSpeed = 720.f;
};
