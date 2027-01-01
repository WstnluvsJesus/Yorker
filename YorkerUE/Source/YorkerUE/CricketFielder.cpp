#include "CricketFielder.h"
#include "CricketObjMesh.h"
#include "Components/SceneComponent.h"
#include "ProceduralMeshComponent.h"

ACricketFielder::ACricketFielder()
{
	PrimaryActorTick.bCanEverTick = false;

	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;

	Body = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Body"));
	Body->SetupAttachment(Root);
	Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACricketFielder::BeginPlay()
{
	Super::BeginPlay();
	LoadCricketObjMesh(Body, TEXT("fielder_body.obj"));
}

void ACricketFielder::SetHome(const FVector& Location)
{
	HomeLocation = Location;
	ResetToHome();
}

void ACricketFielder::ResetToHome()
{
	SetActorLocation(HomeLocation);
}

void ACricketFielder::Chase(const FVector& Target, float DeltaSeconds)
{
	const FVector Current = GetActorLocation();
	FVector FlatTarget(Target.X, Target.Y, HomeLocation.Z);
	const FVector ToTarget = FlatTarget - Current;
	const float Dist = ToTarget.Size2D();
	if (Dist < 8.f)
	{
		return;
	}

	const FVector Step = ToTarget.GetSafeNormal2D() * FMath::Min(Dist, ChaseSpeed * DeltaSeconds);
	SetActorLocation(Current + Step);
	SetActorRotation(Step.Rotation());
}

bool ACricketFielder::IsNear(const FVector& Location, float Radius) const
{
	return FVector::Dist2D(GetActorLocation(), Location) <= Radius;
}
