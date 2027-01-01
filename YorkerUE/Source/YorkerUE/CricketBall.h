#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CricketBall.generated.h"

class UStaticMeshComponent;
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
	FVector GetVelocity() const { return Velocity; }

	virtual void Tick(float DeltaSeconds) override;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USphereComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Mesh;

private:
	FVector Velocity = FVector::ZeroVector;
	FVector BouncePoint = FVector::ZeroVector;
	FVector DeliveryTarget = FVector::ZeroVector;
	bool bInPlay = false;
	bool bBounced = false;
	bool bShot = false;
	float Gravity = 980.f;
};
