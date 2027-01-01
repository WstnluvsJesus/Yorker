#include "CricketBatter.h"
#include "CricketObjMesh.h"
#include "Components/SceneComponent.h"
#include "ProceduralMeshComponent.h"

ACricketBatter::ACricketBatter()
{
	PrimaryActorTick.bCanEverTick = true;

	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;

	Body = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Body"));
	Body->SetupAttachment(Root);
	Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	Bat = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Bat"));
	Bat->SetupAttachment(Root);
	Bat->SetRelativeLocation(FVector(16.f, 22.f, 8.f));
	Bat->SetRelativeRotation(FRotator(0.f, 0.f, 12.f));
	Bat->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACricketBatter::BeginPlay()
{
	Super::BeginPlay();
	LoadCricketObjMesh(Body, TEXT("batter_body.obj"));
	LoadCricketObjMesh(Bat, TEXT("cricket_bat.obj"));
}

void ACricketBatter::StartSwing()
{
	if (bSwinging)
	{
		return;
	}
	bSwinging = true;
	SwingAlpha = 0.f;
}

bool ACricketBatter::HasHitWindow() const
{
	return bSwinging && SwingAlpha >= 0.12f && SwingAlpha <= 0.88f;
}

void ACricketBatter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	if (!bSwinging)
	{
		Bat->SetRelativeRotation(FRotator(0.f, 0.f, 12.f));
		Bat->SetRelativeLocation(FVector(16.f, 22.f, 8.f));
		return;
	}

	SwingAlpha += DeltaSeconds / SwingDuration;
	const float Clamped = FMath::Clamp(SwingAlpha, 0.f, 1.f);
	const float Angle = FMath::Lerp(-50.f, 120.f, Clamped);
	Bat->SetRelativeRotation(FRotator(0.f, Angle, 8.f));
	Bat->SetRelativeLocation(FVector(16.f + Clamped * 18.f, 22.f - Clamped * 30.f, 8.f + Clamped * 10.f));

	if (SwingAlpha >= 1.f)
	{
		bSwinging = false;
		SwingAlpha = 0.f;
		Bat->SetRelativeLocation(FVector(16.f, 22.f, 8.f));
	}
}
