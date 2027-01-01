#include "CricketBall.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "UObject/ConstructorHelpers.h"
#include "Materials/MaterialInstanceDynamic.h"

ACricketBall::ACricketBall()
{
	PrimaryActorTick.bCanEverTick = true;

	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(6.f);
	Collision->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
	Collision->SetCollisionResponseToAllChannels(ECR_Overlap);
	RootComponent = Collision;

	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	Mesh->SetupAttachment(RootComponent);
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Mesh->SetRelativeScale3D(FVector(0.24f));

	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereMesh(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	if (SphereMesh.Succeeded())
	{
		Mesh->SetStaticMesh(SphereMesh.Object);
	}
}

void ACricketBall::ResetTo(const FVector& Location)
{
	SetActorLocation(Location);
	Velocity = FVector::ZeroVector;
	bInPlay = false;
	bBounced = false;
	bShot = false;
}

void ACricketBall::LaunchDelivery(const FVector& Start, const FVector& InBouncePoint, const FVector& Target, float Speed)
{
	SetActorLocation(Start);
	BouncePoint = InBouncePoint;
	DeliveryTarget = Target;
	bInPlay = true;
	bBounced = false;
	bShot = false;

	const FVector ToBounce = (BouncePoint - Start).GetSafeNormal();
	Velocity = ToBounce * Speed;
	Velocity.Z -= 80.f;
}

void ACricketBall::LaunchShot(const FVector& Direction, float Speed)
{
	bShot = true;
	bInPlay = true;
	Velocity = Direction.GetSafeNormal() * Speed;
	Velocity.Z = FMath::Max(Velocity.Z, 180.f);
}

void ACricketBall::StopBall()
{
	bInPlay = false;
	Velocity = FVector::ZeroVector;
}

void ACricketBall::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	if (!bInPlay)
	{
		return;
	}

	Velocity.Z -= Gravity * DeltaSeconds;
	FVector Next = GetActorLocation() + Velocity * DeltaSeconds;

	if (!bShot && !bBounced && Next.Z <= 8.f)
	{
		Next.Z = 8.f;
		bBounced = true;
		const FVector ToTarget = (DeliveryTarget - Next).GetSafeNormal();
		const float Speed = FMath::Max(Velocity.Size() * 0.82f, 900.f);
		Velocity = ToTarget * Speed;
		Velocity.Z = 220.f;
	}
	else if (Next.Z <= 8.f)
	{
		Next.Z = 8.f;
		if (bShot)
		{
			Velocity.Z = FMath::Abs(Velocity.Z) * 0.35f;
			const float Damp = FMath::Pow(0.92f, DeltaSeconds * 60.f);
			Velocity.X *= Damp;
			Velocity.Y *= Damp;
			if (Velocity.Size() < 120.f)
			{
				StopBall();
			}
		}
		else
		{
			Velocity.Z = FMath::Abs(Velocity.Z) * 0.25f;
		}
	}

	SetActorLocation(Next);
	AddActorLocalRotation(FRotator(720.f * DeltaSeconds, 180.f * DeltaSeconds, 0.f));
}
