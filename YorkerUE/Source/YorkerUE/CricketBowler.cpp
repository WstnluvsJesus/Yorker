#include "CricketBowler.h"
#include "CricketObjMesh.h"
#include "Components/SceneComponent.h"
#include "ProceduralMeshComponent.h"

ACricketBowler::ACricketBowler()
{
	PrimaryActorTick.bCanEverTick = true;

	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;

	Body = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Body"));
	Body->SetupAttachment(Root);
	Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	BowlArm = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("BowlArm"));
	BowlArm->SetupAttachment(Root);
	BowlArm->SetRelativeLocation(FVector(0.f, 18.f, 138.f));
	BowlArm->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACricketBowler::BeginPlay()
{
	Super::BeginPlay();
	LoadCricketObjMesh(Body, TEXT("bowler_body.obj"));
	LoadCricketObjMesh(BowlArm, TEXT("bowling_arm.obj"));
}

void ACricketBowler::ResetToMark()
{
	SetActorLocation(MarkLocation);
	SetActorRotation(FRotator(0.f, 0.f, 0.f));
	bRunning = false;
	bReleased = false;
	RunAlpha = 0.f;
	if (BowlArm)
	{
		BowlArm->SetRelativeRotation(FRotator(0.f, 0.f, 0.f));
	}
}

void ACricketBowler::StartRunUp()
{
	ResetToMark();
	bRunning = true;
}

FVector ACricketBowler::GetReleasePoint() const
{
	return GetActorLocation() + FVector(30.f, 18.f, 168.f);
}

void ACricketBowler::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	if (!bRunning)
	{
		if (bReleased && BowlArm)
		{
			BowlArm->SetRelativeRotation(FRotator(0.f, 0.f, -20.f));
		}
		return;
	}

	RunAlpha += DeltaSeconds / 1.15f;
	const float Clamped = FMath::Clamp(RunAlpha, 0.f, 1.f);
	SetActorLocation(FMath::Lerp(MarkLocation, ReleaseLocation, Clamped));

	const float Stride = FMath::Sin(Clamped * 18.f) * 6.f;
	Body->SetRelativeLocation(FVector(0.f, 0.f, FMath::Abs(Stride)));

	// Arm comes over the top in the last third of the run-up.
	const float BowlAlpha = FMath::Clamp((Clamped - 0.55f) / 0.45f, 0.f, 1.f);
	const float ArmPitch = FMath::Lerp(20.f, -160.f, BowlAlpha);
	BowlArm->SetRelativeRotation(FRotator(ArmPitch, 0.f, 0.f));

	if (Clamped >= 1.f)
	{
		bRunning = false;
		bReleased = true;
		Body->SetRelativeLocation(FVector::ZeroVector);
	}
}
