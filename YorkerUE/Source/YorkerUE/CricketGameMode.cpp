#include "CricketGameMode.h"
#include "CricketBall.h"
#include "CricketBatter.h"
#include "CricketBowler.h"
#include "CricketHUD.h"
#include "CricketPlayerController.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

ACricketGameMode::ACricketGameMode()
{
	PrimaryActorTick.bCanEverTick = true;
	HUDClass = ACricketHUD::StaticClass();
	PlayerControllerClass = ACricketPlayerController::StaticClass();
	DefaultPawnClass = nullptr;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderFinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> MaterialFinder(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	if (CubeFinder.Succeeded())
	{
		CubeMesh = CubeFinder.Object;
	}
	if (CylinderFinder.Succeeded())
	{
		CylinderMesh = CylinderFinder.Object;
	}
	if (MaterialFinder.Succeeded())
	{
		BaseMaterial = MaterialFinder.Object;
	}
}

void ACricketGameMode::BeginPlay()
{
	Super::BeginPlay();
	BuildWorld();
	RestartMatch();
}

void ACricketGameMode::ApplyColor(UStaticMeshComponent* MeshComp, const FLinearColor& Color)
{
	if (!MeshComp || !BaseMaterial)
	{
		return;
	}
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(BaseMaterial, this);
	MID->SetVectorParameterValue(TEXT("Color"), Color);
	MeshComp->SetMaterial(0, MID);
}

AActor* ACricketGameMode::SpawnMeshActor(UStaticMesh* Mesh, const FVector& Location, const FRotator& Rotation, const FVector& Scale, const FLinearColor& Color)
{
	if (!Mesh)
	{
		return nullptr;
	}

	AStaticMeshActor* Actor = GetWorld()->SpawnActor<AStaticMeshActor>(Location, Rotation);
	if (!Actor)
	{
		return nullptr;
	}

	UStaticMeshComponent* Comp = Actor->GetStaticMeshComponent();
	Comp->SetMobility(EComponentMobility::Movable);
	Comp->SetStaticMesh(Mesh);
	Comp->SetWorldScale3D(Scale);
	Comp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	ApplyColor(Comp, Color);
	return Actor;
}

void ACricketGameMode::BuildWorld()
{
	if (bWorldBuilt)
	{
		return;
	}
	bWorldBuilt = true;

	SpawnMeshActor(CubeMesh, FVector(0.f, 0.f, 2.f), FRotator::ZeroRotator, FVector(40.f, 40.f, 0.08f), FLinearColor(0.12f, 0.38f, 0.14f));
	SpawnMeshActor(CubeMesh, FVector(80.f, 0.f, 8.f), FRotator::ZeroRotator, FVector(18.5f, 3.05f, 0.08f), FLinearColor(0.62f, 0.48f, 0.28f));
	SpawnMeshActor(CubeMesh, FVector(700.f, 0.f, 6.f), FRotator::ZeroRotator, FVector(0.08f, 3.05f, 0.02f), FLinearColor::White);
	SpawnMeshActor(CubeMesh, FVector(-540.f, 0.f, 6.f), FRotator::ZeroRotator, FVector(0.08f, 3.05f, 0.02f), FLinearColor::White);

	const FLinearColor StumpColor(0.86f, 0.74f, 0.42f);
	for (int32 i = -1; i <= 1; ++i)
	{
		SpawnMeshActor(CylinderMesh, FVector(780.f, i * 11.f, 36.f), FRotator::ZeroRotator, FVector(0.06f, 0.06f, 0.72f), StumpColor);
		SpawnMeshActor(CylinderMesh, FVector(-620.f, i * 11.f, 36.f), FRotator::ZeroRotator, FVector(0.06f, 0.06f, 0.72f), StumpColor);
	}
	SpawnMeshActor(CubeMesh, FVector(780.f, 0.f, 74.f), FRotator::ZeroRotator, FVector(0.04f, 0.28f, 0.03f), StumpColor);
	SpawnMeshActor(CubeMesh, FVector(-620.f, 0.f, 74.f), FRotator::ZeroRotator, FVector(0.04f, 0.28f, 0.03f), StumpColor);

	Batter = GetWorld()->SpawnActor<ACricketBatter>(FVector(740.f, 35.f, 0.f), FRotator(0.f, 180.f, 0.f));
	if (Batter)
	{
		ApplyColor(Batter->Body, FLinearColor(0.12f, 0.28f, 0.62f));
		ApplyColor(Batter->Head, FLinearColor(0.86f, 0.68f, 0.52f));
		ApplyColor(Batter->Bat, FLinearColor(0.72f, 0.55f, 0.28f));
	}

	Bowler = GetWorld()->SpawnActor<ACricketBowler>(FVector(-900.f, 40.f, 0.f), FRotator::ZeroRotator);
	if (Bowler)
	{
		ApplyColor(Bowler->Body, FLinearColor(0.62f, 0.12f, 0.12f));
		ApplyColor(Bowler->Head, FLinearColor(0.86f, 0.68f, 0.52f));
	}

	Ball = GetWorld()->SpawnActor<ACricketBall>(FVector(-860.f, 20.f, 160.f), FRotator::ZeroRotator);
	if (Ball)
	{
		ApplyColor(Ball->Mesh, FLinearColor(0.72f, 0.08f, 0.08f));
	}

	MatchCamera = GetWorld()->SpawnActor<ACameraActor>(FVector(1120.f, 55.f, 195.f), FRotator(-12.f, 180.f, 0.f));
	if (MatchCamera)
	{
		MatchCamera->GetCameraComponent()->SetFieldOfView(70.f);
	}

	if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
	{
		if (MatchCamera)
		{
			PC->SetViewTarget(MatchCamera);
		}
	}
}

void ACricketGameMode::RestartMatch()
{
	Runs = 0;
	Wickets = 0;
	BallsBowled = 0;
	BallsThisOver = 0;
	OversCompleted = 0;
	LastOutcome = ECricketOutcome::None;
	LastBallLine.Reset();
	Phase = ECricketPhase::WaitingForDelivery;
	PhaseTime = 0.f;
	bSwingQueued = false;
	SwingRequestTime = -1.f;

	if (Bowler)
	{
		Bowler->ResetToMark();
	}
	if (Ball)
	{
		Ball->ResetTo(FVector(-860.f, 20.f, 160.f));
	}
}

void ACricketGameMode::RequestDelivery()
{
	if (Phase == ECricketPhase::WaitingForDelivery)
	{
		StartDelivery();
	}
}

void ACricketGameMode::RequestSwing()
{
	if (Phase == ECricketPhase::BallInFlight)
	{
		bSwingQueued = true;
		SwingRequestTime = GetWorld()->GetTimeSeconds();
		UE_LOG(LogTemp, Display, TEXT("Yorker swing requested"));
		if (Batter)
		{
			Batter->StartSwing();
		}
	}
}

void ACricketGameMode::StartDelivery()
{
	Phase = ECricketPhase::BowlerRunUp;
	PhaseTime = 0.f;
	bSwingQueued = false;
	SwingRequestTime = -1.f;
	LastBallLine.Reset();
	if (Bowler)
	{
		Bowler->StartRunUp();
	}
	if (Ball)
	{
		Ball->ResetTo(Bowler ? Bowler->GetReleasePoint() : FVector(-860.f, 20.f, 160.f));
	}
}

void ACricketGameMode::ReleaseBall()
{
	Phase = ECricketPhase::BallInFlight;
	PhaseTime = 0.f;
	LastBallX = -1000.f;
	if (!Ball)
	{
		return;
	}

	const float Line = FMath::FRandRange(-18.f, 18.f);
	const float Length = FMath::FRandRange(80.f, 260.f);
	const FVector Start = Bowler ? Bowler->GetReleasePoint() : FVector(-590.f, 20.f, 160.f);
	const FVector Bounce(780.f - Length, Line, 8.f);
	const FVector Target(790.f, Line * 0.4f, 40.f);
	Ball->LaunchDelivery(Start, Bounce, Target, 1750.f);
}

bool ACricketGameMode::BallHitsStumps() const
{
	if (!Ball)
	{
		return false;
	}
	const FVector Loc = Ball->GetActorLocation();
	return Loc.X >= 760.f && Loc.X <= 800.f && FMath::Abs(Loc.Y) <= 22.f && Loc.Z <= 78.f;
}

int32 ACricketGameMode::ScoreFromTiming(float TimingError) const
{
	const float AbsErr = FMath::Abs(TimingError);
	if (AbsErr < 0.05f)
	{
		return 6;
	}
	if (AbsErr < 0.10f)
	{
		return 4;
	}
	if (AbsErr < 0.16f)
	{
		return 2;
	}
	return 1;
}

void ACricketGameMode::ResolveDeadBall()
{
	++BallsBowled;
	++BallsThisOver;
	if (BallsThisOver >= 6)
	{
		BallsThisOver = 0;
		++OversCompleted;
	}

	Phase = ECricketPhase::ShotResolved;
	PhaseTime = 0.f;

	if (Wickets >= MaxWickets || OversCompleted >= MaxOvers)
	{
		FinishInnings();
	}
}

void ACricketGameMode::FinishInnings()
{
	Phase = ECricketPhase::InningsOver;
	LastBallLine = FString::Printf(TEXT("Innings over: %d/%d from %d.%d overs. Press R to play again."), Runs, Wickets, OversCompleted, BallsThisOver);
}

void ACricketGameMode::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	PhaseTime += DeltaSeconds;

	if (Phase == ECricketPhase::WaitingForDelivery && PhaseTime > 1.4f)
	{
		StartDelivery();
	}

	if (Phase == ECricketPhase::BowlerRunUp && Bowler)
	{
		if (Ball)
		{
			Ball->ResetTo(Bowler->GetReleasePoint());
		}
		if (Bowler->HasReleased())
		{
			ReleaseBall();
		}
	}

	if (Phase == ECricketPhase::BallInFlight && Ball && Batter)
	{
		const FVector BallLoc = Ball->GetActorLocation();
		const bool bCrossedContact = LastBallX < 830.f && BallLoc.X > 500.f;
		const bool bNearBatter = (BallLoc.X >= 500.f && BallLoc.X <= 830.f) || bCrossedContact;
		LastBallX = BallLoc.X;

		const float SwingAge = bSwingQueued ? (GetWorld()->GetTimeSeconds() - SwingRequestTime) : 0.f;
		if (bSwingQueued && SwingAge > 0.85f)
		{
			bSwingQueued = false;
		}

		if (bSwingQueued && SwingAge >= 0.05f && SwingAge <= 0.85f && bNearBatter && BallLoc.Z < 260.f)
		{
			const float TimingError = (BallLoc.X - 740.f) / 160.f;
			const int32 Scored = ScoreFromTiming(TimingError);
			Runs += Scored;
			LastOutcome = ECricketOutcome::Runs;
			LastBallLine = FString::Printf(TEXT("%d run%s"), Scored, Scored == 1 ? TEXT("") : TEXT("s"));
			UE_LOG(LogTemp, Display, TEXT("Yorker hit for %d at X=%.1f"), Scored, BallLoc.X);
			const FVector ShotDir = FVector(-0.35f, FMath::FRandRange(-0.8f, 0.8f), 0.35f);
			Ball->LaunchShot(ShotDir, 1400.f + Scored * 80.f);
			bSwingQueued = false;
			ResolveDeadBall();
			return;
		}

		if (BallHitsStumps())
		{
			++Wickets;
			LastOutcome = ECricketOutcome::Bowled;
			LastBallLine = TEXT("Wicket: bowled");
			UE_LOG(LogTemp, Display, TEXT("Yorker wicket: bowled"));
			Ball->StopBall();
			ResolveDeadBall();
			return;
		}

		if (BallLoc.X > 860.f || PhaseTime > 3.5f)
		{
			if (bSwingQueued)
			{
				LastOutcome = ECricketOutcome::Caught;
				++Wickets;
				LastBallLine = TEXT("Wicket: mistimed swing, caught");
				UE_LOG(LogTemp, Display, TEXT("Yorker wicket: caught"));
			}
			else
			{
				LastOutcome = ECricketOutcome::Dot;
				LastBallLine = TEXT("Dot ball");
				UE_LOG(LogTemp, Display, TEXT("Yorker dot ball"));
			}
			Ball->StopBall();
			ResolveDeadBall();
		}
	}

	if (Phase == ECricketPhase::ShotResolved && PhaseTime > 1.6f)
	{
		Phase = ECricketPhase::WaitingForDelivery;
		PhaseTime = 0.f;
		if (Bowler)
		{
			Bowler->ResetToMark();
		}
		if (Ball)
		{
			Ball->ResetTo(FVector(-860.f, 20.f, 160.f));
		}
	}
}

FString ACricketGameMode::GetScoreLine() const
{
	return FString::Printf(TEXT("%d/%d    Overs %d.%d / %d"), Runs, Wickets, OversCompleted, BallsThisOver, MaxOvers);
}

FString ACricketGameMode::GetStatusLine() const
{
	switch (Phase)
	{
	case ECricketPhase::WaitingForDelivery:
		return TEXT("Bowler walking back. Next ball soon.");
	case ECricketPhase::BowlerRunUp:
		return TEXT("Bowler running in...");
	case ECricketPhase::BallInFlight:
		return TEXT("Ball coming down. Time the swing.");
	case ECricketPhase::ShotResolved:
		return TEXT("Ball complete.");
	case ECricketPhase::InningsOver:
		return TEXT("Innings complete.");
	default:
		return TEXT("");
	}
}

FString ACricketGameMode::GetHelpLine() const
{
	return TEXT("Space or Click when the ball reaches the bat. Enter bowls now. R restarts.");
}
