#include "CricketBatter.h"
#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "UObject/ConstructorHelpers.h"

ACricketBatter::ACricketBatter()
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

	Bat = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Bat"));
	Bat->SetupAttachment(Root);
	Bat->SetRelativeLocation(FVector(18.f, 32.f, 62.f));
	Bat->SetRelativeRotation(FRotator(0.f, 0.f, 18.f));
	Bat->SetRelativeScale3D(FVector(0.10f, 0.22f, 0.95f));
	Bat->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderMesh(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereMesh(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeMesh(TEXT("/Engine/BasicShapes/Cube.Cube"));
	if (CylinderMesh.Succeeded())
	{
		Body->SetStaticMesh(CylinderMesh.Object);
	}
	if (SphereMesh.Succeeded())
	{
		Head->SetStaticMesh(SphereMesh.Object);
	}
	if (CubeMesh.Succeeded())
	{
		Bat->SetStaticMesh(CubeMesh.Object);
	}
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
		Bat->SetRelativeRotation(FRotator(0.f, 0.f, 18.f));
		Bat->SetRelativeLocation(FVector(18.f, 32.f, 62.f));
		return;
	}

	SwingAlpha += DeltaSeconds / SwingDuration;
	const float Clamped = FMath::Clamp(SwingAlpha, 0.f, 1.f);
	const float Angle = FMath::Lerp(-40.f, 110.f, Clamped);
	Bat->SetRelativeRotation(FRotator(0.f, Angle, 10.f));
	Bat->SetRelativeLocation(FVector(18.f + Clamped * 16.f, 32.f - Clamped * 28.f, 62.f));

	if (SwingAlpha >= 1.f)
	{
		bSwinging = false;
		SwingAlpha = 0.f;
		Bat->SetRelativeLocation(FVector(18.f, 32.f, 62.f));
	}
}
