#include "CricketGameMode.h"
#include "CricketBall.h"
#include "CricketBatter.h"
#include "CricketBowler.h"
#include "CricketFielder.h"
#include "CricketHUD.h"
#include "CricketObjMesh.h"
#include "CricketPlayerController.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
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

void ACricketGameMode::ApplyColor(UMeshComponent* MeshComp, const FLinearColor& Color)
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

UProceduralMeshComponent* ACricketGameMode::SpawnObjActor(const FString& FileName, const FVector& Location, const FRotator& Rotation, const FLinearColor& Color)
{
	AActor* Actor = GetWorld()->SpawnActor<AActor>(Location, Rotation);
	if (!Actor)
	{
		return nullptr;
	}

	USceneComponent* Root = NewObject<USceneComponent>(Actor, TEXT("Root"));
	Actor->SetRootComponent(Root);
	Root->RegisterComponent();
	Actor->SetActorLocation(Location);
	Actor->SetActorRotation(Rotation);

	UProceduralMeshComponent* Mesh = NewObject<UProceduralMeshComponent>(Actor, TEXT("Mesh"));
	Mesh->SetupAttachment(Root);
	Mesh->RegisterComponent();
	LoadCricketObjMesh(Mesh, FileName);
	ApplyColor(Mesh, Color);
	return Mesh;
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

	const FLinearColor Rope(0.92f, 0.92f, 0.88f);
	for (int32 i = 0; i < 36; ++i)
	{
		const float Angle = (2.f * PI * i) / 36.f;
		const FVector Loc = FieldCenter + FVector(FMath::Cos(Angle) * BoundaryRadius, FMath::Sin(Angle) * BoundaryRadius, 10.f);
		SpawnMeshActor(CubeMesh, Loc, FRotator(0.f, FMath::RadiansToDegrees(Angle), 0.f), FVector(0.18f, 1.4f, 0.18f), Rope);
	}

	const FLinearColor StumpColor(0.86f, 0.74f, 0.42f);
	SpawnObjActor(TEXT("wicket.obj"), FVector(780.f, 0.f, 0.f), FRotator::ZeroRotator, StumpColor);
	SpawnObjActor(TEXT("wicket.obj"), FVector(-620.f, 0.f, 0.f), FRotator::ZeroRotator, StumpColor);

	Batter = GetWorld()->SpawnActor<ACricketBatter>(FVector(740.f, 35.f, 0.f), FRotator(0.f, 180.f, 0.f));
	if (Batter)
	{
		ApplyColor(Batter->Body, FLinearColor(0.92f, 0.92f, 0.88f));
		ApplyColor(Batter->Bat, FLinearColor(0.72f, 0.55f, 0.28f));
	}

	Bowler = GetWorld()->SpawnActor<ACricketBowler>(FVector(-900.f, 40.f, 0.f), FRotator::ZeroRotator);
	if (Bowler)
	{
		ApplyColor(Bowler->Body, FLinearColor(0.62f, 0.12f, 0.12f));
		ApplyColor(Bowler->BowlArm, FLinearColor(0.62f, 0.12f, 0.12f));
	}

	const FVector FielderSpots[] = {
		FVector(420.f, 520.f, 0.f),
		FVector(180.f, 780.f, 0.f),
		FVector(-80.f, 640.f, 0.f),
		FVector(420.f, -520.f, 0.f),
		FVector(180.f, -780.f, 0.f),
		FVector(-80.f, -640.f, 0.f),
		FVector(980.f, 280.f, 0.f),
		FVector(980.f, -280.f, 0.f)
	};
	for (const FVector& Spot : FielderSpots)
	{
		ACricketFielder* Fielder = GetWorld()->SpawnActor<ACricketFielder>(Spot, FRotator::ZeroRotator);
		if (Fielder)
		{
			Fielder->SetHome(Spot);
			ApplyColor(Fielder->Body, FLinearColor(0.62f, 0.12f, 0.12f));
			Fielders.Add(Fielder);
		}
	}

	Ball = GetWorld()->SpawnActor<ACricketBall>(FVector(-860.f, 20.f, 160.f), FRotator::ZeroRotator);
	if (Ball)
	{
		ApplyColor(Ball->Mesh, FLinearColor(0.72f, 0.08f, 0.08f));
		TArray<UProceduralMeshComponent*> BallMeshes;
		Ball->GetComponents<UProceduralMeshComponent>(BallMeshes);
		for (UProceduralMeshComponent* BallMesh : BallMeshes)
		{
			ApplyColor(BallMesh, FLinearColor(0.85f, 0.18f, 0.12f));
		}
	}

	MatchCamera = GetWorld()->SpawnActor<ACameraActor>(FVector(1180.f, 210.f, 250.f), FRotator(-12.f, 190.f, 0.f));
	if (MatchCamera)
	{
		MatchCamera->GetCameraComponent()->SetFieldOfView(68.f);
	}

	if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
	{
		if (MatchCamera)
		{
			PC->SetViewTarget(MatchCamera);
		}
	}
}

void ACricketGameMode::ResetFielders()
{
	for (ACricketFielder* Fielder : Fielders)
	{
		if (Fielder)
		{
			Fielder->ResetToHome();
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
	PendingRuns = 0;
	bPendingLoft = false;
	bContactMade = false;
	ResetFielders();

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
		return;
	}
	UE_LOG(LogTemp, Display, TEXT("Yorker swing ignored"));
}

void ACricketGameMode::StartDelivery()
{
	Phase = ECricketPhase::BowlerRunUp;
	PhaseTime = 0.f;
	bSwingQueued = false;
	SwingRequestTime = -1.f;
	bContactMade = false;
	LastBallLine.Reset();
	ResetFielders();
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
	UE_LOG(LogTemp, Display, TEXT("Yorker delivery released"));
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

ACricketFielder* ACricketGameMode::NearestFielder(const FVector& Location) const
{
	ACricketFielder* Best = nullptr;
	float BestDist = TNumericLimits<float>::Max();
	for (ACricketFielder* Fielder : Fielders)
	{
		if (!Fielder)
		{
			continue;
		}
		const float Dist = FVector::Dist2D(Fielder->GetActorLocation(), Location);
		if (Dist < BestDist)
		{
			BestDist = Dist;
			Best = Fielder;
		}
	}
	return Best;
}

void ACricketGameMode::BeginShot(int32 Scored, bool bLofted, float TimingError)
{
	PendingRuns = Scored;
	bPendingLoft = bLofted;
	bContactMade = true;
	bSwingQueued = false;
	Phase = ECricketPhase::ShotInPlay;
	PhaseTime = 0.f;
	LastOutcome = ECricketOutcome::Runs;
	LastBallLine = TEXT("Shot played");
	UE_LOG(LogTemp, Display, TEXT("Yorker hit for %d timing=%.2f"), Scored, TimingError);

	const float Side = FMath::FRandRange(-0.85f, 0.85f);
	FVector ShotDir(-0.25f, Side, bLofted ? 0.55f : 0.18f);
	if (Scored >= 4)
	{
		ShotDir = FVector(-0.15f, Side, bLofted ? 0.62f : 0.12f);
	}
	Ball->LaunchShot(ShotDir, 1200.f + Scored * 140.f);
}

void ACricketGameMode::UpdateShot(float DeltaSeconds)
{
	if (!Ball)
	{
		ResolveDeadBall();
		return;
	}

	const FVector BallLoc = Ball->GetActorLocation();
	for (ACricketFielder* Fielder : Fielders)
	{
		if (Fielder)
		{
			Fielder->Chase(BallLoc, DeltaSeconds);
		}
	}

	const float DistFromCenter = FVector::Dist2D(BallLoc, FieldCenter);
	if (DistFromCenter >= BoundaryRadius)
	{
		const bool bSix = bPendingLoft && !Ball->HasShotBounced();
		const int32 Awarded = bSix ? 6 : 4;
		Runs += Awarded;
		LastOutcome = ECricketOutcome::Boundary;
		LastBallLine = bSix ? TEXT("SIX") : TEXT("FOUR");
		UE_LOG(LogTemp, Display, TEXT("Yorker boundary %d"), Awarded);
		Ball->StopBall();
		ResolveDeadBall();
		return;
	}

	ACricketFielder* Chaser = NearestFielder(BallLoc);
	if (Chaser && Chaser->IsNear(BallLoc, 90.f) && BallLoc.Z < 140.f)
	{
		if (bPendingLoft && !Ball->HasShotBounced() && BallLoc.Z > 40.f && PendingRuns <= 2)
		{
			++Wickets;
			LastOutcome = ECricketOutcome::Caught;
			LastBallLine = TEXT("Wicket: caught");
			UE_LOG(LogTemp, Display, TEXT("Yorker wicket: caught"));
		}
		else
		{
			const int32 Awarded = FMath::Clamp(PendingRuns, 1, 3);
			Runs += Awarded;
			LastOutcome = ECricketOutcome::Runs;
			LastBallLine = FString::Printf(TEXT("%d run%s, fielded"), Awarded, Awarded == 1 ? TEXT("") : TEXT("s"));
			UE_LOG(LogTemp, Display, TEXT("Yorker fielded for %d"), Awarded);
		}
		Ball->StopBall();
		ResolveDeadBall();
		return;
	}

	if (!Ball->IsInPlay() || PhaseTime > 4.5f)
	{
		const int32 Awarded = FMath::Clamp(PendingRuns, 1, 3);
		Runs += Awarded;
		LastOutcome = ECricketOutcome::Runs;
		LastBallLine = FString::Printf(TEXT("%d run%s"), Awarded, Awarded == 1 ? TEXT("") : TEXT("s"));
		UE_LOG(LogTemp, Display, TEXT("Yorker shot stopped for %d"), Awarded);
		Ball->StopBall();
		ResolveDeadBall();
	}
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

	if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
	{
		if (PC->WasInputKeyJustPressed(EKeys::SpaceBar) || PC->WasInputKeyJustPressed(EKeys::LeftMouseButton))
		{
			RequestSwing();
		}
		if (PC->WasInputKeyJustPressed(EKeys::R))
		{
			RestartMatch();
		}
		if (PC->WasInputKeyJustPressed(EKeys::Enter))
		{
			RequestDelivery();
		}
	}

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
		const bool bCrossedContact = LastBallX < 820.f && BallLoc.X > 640.f && LastBallX > 400.f;
		const bool bNearBatter = (BallLoc.X >= 640.f && BallLoc.X <= 820.f) || bCrossedContact;
		LastBallX = BallLoc.X;

		const float SwingAge = bSwingQueued ? (GetWorld()->GetTimeSeconds() - SwingRequestTime) : 0.f;
		if (bSwingQueued && SwingAge > 0.85f)
		{
			bSwingQueued = false;
		}

		if (bSwingQueued && Batter->HasHitWindow() && bNearBatter && BallLoc.Z < 260.f)
		{
			const float ContactX = (BallLoc.X >= 640.f && BallLoc.X <= 820.f) ? BallLoc.X : 740.f;
			const float TimingError = (ContactX - 740.f) / 160.f;
			if (FMath::Abs(TimingError) <= 0.32f)
			{
				const int32 Scored = ScoreFromTiming(TimingError);
				BeginShot(Scored, Scored >= 4, TimingError);
				return;
			}

			// Mistimed contact: the ball loops up and a fielder can take the catch.
			BeginShot(1, true, TimingError);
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
			if (Batter->IsSwinging() || bSwingQueued)
			{
				LastOutcome = ECricketOutcome::Miss;
				LastBallLine = TEXT("Swing and a miss");
				UE_LOG(LogTemp, Display, TEXT("Yorker swing and a miss"));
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

	if (Phase == ECricketPhase::ShotInPlay)
	{
		UpdateShot(DeltaSeconds);
	}

	if (Phase == ECricketPhase::ShotResolved && PhaseTime > 1.6f)
	{
		Phase = ECricketPhase::WaitingForDelivery;
		PhaseTime = 0.f;
		ResetFielders();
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
	case ECricketPhase::ShotInPlay:
		return TEXT("Fielders chasing. Watch the rope.");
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
