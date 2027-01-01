#include "CricketBowler.h"
#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "UObject/ConstructorHelpers.h"

ACricketBowler::ACricketBowler()
{
	PrimaryActorTick.bCanEverTick = true;

	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;

	Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));
	Body->SetupAttachment(Root);
	Body->SetRelativeLocation(FVector(0.f, 0.f, 70.f));
	Body->SetRelativeScale3D(FVector(0.45f, 0.35f, 1.2f));
	Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	Head = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Head"));
	Head->SetupAttachment(Root);
	Head->SetRelativeLocation(FVector(0.f, 0.f, 145.f));
	Head->SetRelativeScale3D(FVector(0.28f));
	Head->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderMesh(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereMesh(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	if (CylinderMesh.Succeeded())
	{
		Body->SetStaticMesh(CylinderMesh.Object);
	}
	if (SphereMesh.Succeeded())
	{
		Head->SetStaticMesh(SphereMesh.Object);
	}
}

void ACricketBowler::ResetToMark()
{
	SetActorLocation(MarkLocation);
	SetActorRotation(FRotator(0.f, 0.f, 0.f));
	bRunning = false;
	bReleased = false;
	RunAlpha = 0.f;
}

void ACricketBowler::StartRunUp()
{
	ResetToMark();
	bRunning = true;
}

FVector ACricketBowler::GetReleasePoint() const
{
	return GetActorLocation() + FVector(30.f, 0.f, 160.f);
}

void ACricketBowler::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	if (!bRunning)
	{
		return;
	}

	RunAlpha += DeltaSeconds / 1.15f;
	const float Clamped = FMath::Clamp(RunAlpha, 0.f, 1.f);
	SetActorLocation(FMath::Lerp(MarkLocation, ReleaseLocation, Clamped));

	if (Clamped >= 1.f)
	{
		bRunning = false;
		bReleased = true;
	}
}
