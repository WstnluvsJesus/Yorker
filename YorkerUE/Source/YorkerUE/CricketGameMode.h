#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "CricketTypes.h"
#include "CricketGameMode.generated.h"

class ACricketBall;
class ACricketBatter;
class ACricketBowler;
class ACricketFielder;
class ACameraActor;
class UStaticMesh;
class UMaterialInterface;
class UMeshComponent;
class UProceduralMeshComponent;

UCLASS()
class YORKERUE_API ACricketGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ACricketGameMode();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void RequestDelivery();
	void RequestSwing();
	void RestartMatch();

	FString GetScoreLine() const;
	FString GetStatusLine() const;
	FString GetHelpLine() const;
	FString GetLastBallLine() const { return LastBallLine; }

private:
	void BuildWorld();
	AActor* SpawnMeshActor(UStaticMesh* Mesh, const FVector& Location, const FRotator& Rotation, const FVector& Scale, const FLinearColor& Color);
	UProceduralMeshComponent* SpawnObjActor(const FString& FileName, const FVector& Location, const FRotator& Rotation, const FLinearColor& Color);
	void ApplyColor(UMeshComponent* MeshComp, const FLinearColor& Color);
	void StartDelivery();
	void ReleaseBall();
	void ResolveDeadBall();
	void FinishInnings();
	void ResetFielders();
	void BeginShot(int32 Scored, bool bLofted, float TimingError);
	void UpdateShot(float DeltaSeconds);
	bool BallHitsStumps() const;
	int32 ScoreFromTiming(float TimingError) const;
	ACricketFielder* NearestFielder(const FVector& Location) const;

	UPROPERTY()
	TObjectPtr<ACricketBall> Ball;

	UPROPERTY()
	TObjectPtr<ACricketBatter> Batter;

	UPROPERTY()
	TObjectPtr<ACricketBowler> Bowler;

	UPROPERTY()
	TObjectPtr<ACameraActor> MatchCamera;

	UPROPERTY()
	TArray<TObjectPtr<ACricketFielder>> Fielders;

	UPROPERTY()
	TObjectPtr<UStaticMesh> CubeMesh;

	UPROPERTY()
	TObjectPtr<UStaticMesh> CylinderMesh;

	UPROPERTY()
	TObjectPtr<UMaterialInterface> BaseMaterial;

	ECricketPhase Phase = ECricketPhase::WaitingForDelivery;
	ECricketOutcome LastOutcome = ECricketOutcome::None;

	int32 Runs = 0;
	int32 Wickets = 0;
	int32 BallsBowled = 0;
	int32 BallsThisOver = 0;
	int32 OversCompleted = 0;
	int32 MaxOvers = 2;
	int32 MaxWickets = 2;
	int32 PendingRuns = 0;

	float PhaseTime = 0.f;
	float SwingRequestTime = -1.f;
	bool bSwingQueued = false;
	bool bWorldBuilt = false;
	bool bPendingLoft = false;
	bool bContactMade = false;
	FString LastBallLine;
	FVector StumpCenter = FVector(780.f, 0.f, 40.f);
	FVector FieldCenter = FVector(80.f, 0.f, 0.f);
	float BoundaryRadius = 1500.f;
	float LastBallX = -1000.f;
};
