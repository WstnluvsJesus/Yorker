#include "CricketBall.h"
#include "CricketObjMesh.h"
#include "Components/SphereComponent.h"
#include "ProceduralMeshComponent.h"

ACricketBall::ACricketBall()
{
	PrimaryActorTick.bCanEverTick = true;

	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(8.f);
	Collision->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
	Collision->SetCollisionResponseToAllChannels(ECR_Overlap);
	RootComponent = Collision;

	Mesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Mesh"));
	Mesh->SetupAttachment(RootComponent);
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACricketBall::BeginPlay()
{
	Super::BeginPlay();
	LoadCricketObjMesh(Mesh, TEXT("cricket_ball.obj"));
	Mesh->SetRelativeScale3D(FVector(2.1f));

	for (int32 i = 0; i < 10; ++i)
	{
		UProceduralMeshComponent* Dot = NewObject<UProceduralMeshComponent>(this);
		Dot->SetupAttachment(RootComponent);
		Dot->RegisterComponent();
		Dot->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Dot->SetUsingAbsoluteLocation(true);
		Dot->SetVisibility(false);
		LoadCricketObjMesh(Dot, TEXT("cricket_ball.obj"));
		Dot->SetWorldScale3D(FVector(0.45f));
		Trail.Add(Dot);
	}
}

void ACricketBall::ResetTo(const FVector& Location)
{
	SetActorLocation(Location);
	Velocity = FVector::ZeroVector;
	bInPlay = false;
	bBounced = false;
	bShotBounced = false;
	bShot = false;
	TrailPoints.Reset();
	for (UProceduralMeshComponent* Dot : Trail)
	{
		if (Dot)
		{
			Dot->SetVisibility(false);
		}
	}
}

void ACricketBall::LaunchDelivery(const FVector& Start, const FVector& InBouncePoint, const FVector& Target, float Speed)
{
	SetActorLocation(Start);
	BouncePoint = InBouncePoint;
	DeliveryTarget = Target;
	bInPlay = true;
	bBounced = false;
	bShotBounced = false;
	bShot = false;
	TrailPoints.Reset();

	const float FlightTime = FMath::Clamp((BouncePoint - Start).Size() / FMath::Max(Speed, 1.f), 0.7f, 1.15f);
	const FVector Delta = BouncePoint - Start;
	Velocity.X = Delta.X / FlightTime;
	Velocity.Y = Delta.Y / FlightTime;
	Velocity.Z = Delta.Z / FlightTime + 0.5f * Gravity * FlightTime;
}

void ACricketBall::LaunchShot(const FVector& Direction, float Speed)
{
	bShot = true;
	bInPlay = true;
	bShotBounced = false;
	Velocity = Direction.GetSafeNormal() * Speed;
	Velocity.Z = FMath::Max(Velocity.Z, 180.f);
}

void ACricketBall::StopBall()
{
	bInPlay = false;
	Velocity = FVector::ZeroVector;
}

void ACricketBall::UpdateTrail()
{
	if (!bInPlay)
	{
		return;
	}

	TrailPoints.Insert(GetActorLocation(), 0);
	if (TrailPoints.Num() > Trail.Num())
	{
		TrailPoints.SetNum(Trail.Num());
	}

	for (int32 i = 0; i < Trail.Num(); ++i)
	{
		UProceduralMeshComponent* Dot = Trail[i];
		if (!Dot)
		{
			continue;
		}
		if (TrailPoints.IsValidIndex(i))
		{
			Dot->SetVisibility(true);
			Dot->SetWorldLocation(TrailPoints[i]);
			const float Scale = FMath::Lerp(0.55f, 0.18f, static_cast<float>(i) / FMath::Max(Trail.Num() - 1, 1));
			Dot->SetWorldScale3D(FVector(Scale));
		}
		else
		{
			Dot->SetVisibility(false);
		}
	}
}

void ACricketBall::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	if (!bInPlay)
	{
		return;
	}

	// Substep so a slow software-rendered frame cannot skip the pitch or the bat.
	const int32 Steps = FMath::Max(1, FMath::CeilToInt(DeltaSeconds / 0.016f));
	const float Step = DeltaSeconds / static_cast<float>(Steps);
	for (int32 StepIndex = 0; StepIndex < Steps && bInPlay; ++StepIndex)
	{
		Velocity.Z -= Gravity * Step;
		FVector Next = GetActorLocation() + Velocity * Step;

		if (!bShot && !bBounced && Next.Z <= 8.f)
		{
			Next.Z = 8.f;
			bBounced = true;
			const FVector ToTarget = (DeliveryTarget - Next).GetSafeNormal();
			const float Speed = FMath::Clamp(Velocity.Size() * 0.55f, 620.f, 980.f);
			Velocity = ToTarget * Speed;
			Velocity.Z = 210.f;
			UE_LOG(LogTemp, Display, TEXT("Yorker ball bounced at X=%.1f Y=%.1f"), Next.X, Next.Y);
		}
		else if (Next.Z <= 8.f)
		{
			Next.Z = 8.f;
			if (bShot)
			{
				if (!bShotBounced)
				{
					bShotBounced = true;
					bBounced = true;
					UE_LOG(LogTemp, Display, TEXT("Yorker shot bounced"));
				}
				Velocity.Z = FMath::Abs(Velocity.Z) * 0.35f;
				const float Damp = FMath::Pow(0.92f, Step * 60.f);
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
		AddActorLocalRotation(FRotator(720.f * Step, 180.f * Step, 0.f));
	}

	TrailTimer += DeltaSeconds;
	if (TrailTimer >= 0.03f)
	{
		TrailTimer = 0.f;
		UpdateTrail();
	}
}
