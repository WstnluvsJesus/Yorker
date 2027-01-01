#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CricketBall.generated.h"

class UProceduralMeshComponent;
class USphereComponent;

UCLASS()
class YORKERUE_API ACricketBall : public AActor
{
	GENERATED_BODY()

public:
	ACricketBall();

	void ResetTo(const FVector& Location);
	void LaunchDelivery(const FVector& Start, const FVector& BouncePoint, const FVector& Target, float Speed);
	void LaunchShot(const FVector& Direction, float Speed);
	void StopBall();

	bool IsInPlay() const { return bInPlay; }
	bool HasBounced() const { return bBounced; }
	bool HasShotBounced() const { return bShotBounced; }
	bool WasShot() const { return bShot; }
	FVector GetVelocity() const { return Velocity; }

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USphereComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UProceduralMeshComponent> Mesh;

private:
	void UpdateTrail();

	UPROPERTY()
	TArray<TObjectPtr<UProceduralMeshComponent>> Trail;

	TArray<FVector> TrailPoints;
	FVector Velocity = FVector::ZeroVector;
	FVector BouncePoint = FVector::ZeroVector;
	FVector DeliveryTarget = FVector::ZeroVector;
	bool bInPlay = false;
	bool bBounced = false;
	bool bShotBounced = false;
	bool bShot = false;
	float Gravity = 980.f;
	float TrailTimer = 0.f;
};
