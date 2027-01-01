#include "CricketPlayerController.h"
#include "CricketGameMode.h"
#include "Camera/CameraActor.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"

ACricketPlayerController::ACricketPlayerController()
{
	bShowMouseCursor = false;
}

void ACricketPlayerController::BeginPlay()
{
	Super::BeginPlay();

	FInputModeGameOnly InputMode;
	SetInputMode(InputMode);

	TArray<AActor*> Cameras;
	UGameplayStatics::GetAllActorsOfClass(this, ACameraActor::StaticClass(), Cameras);
	if (Cameras.Num() > 0)
	{
		SetViewTarget(Cameras[0]);
	}
}

void ACricketPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
	if (!InputComponent)
	{
		return;
	}

	UE_LOG(LogTemp, Display, TEXT("Yorker input bindings ready"));
	InputComponent->BindKey(EKeys::SpaceBar, IE_Pressed, this, &ACricketPlayerController::OnSwing);
	InputComponent->BindKey(EKeys::LeftMouseButton, IE_Pressed, this, &ACricketPlayerController::OnSwing);
	InputComponent->BindKey(EKeys::Enter, IE_Pressed, this, &ACricketPlayerController::OnBowl);
	InputComponent->BindKey(EKeys::R, IE_Pressed, this, &ACricketPlayerController::OnRestart);
}

void ACricketPlayerController::OnSwing()
{
	if (ACricketGameMode* GM = GetWorld()->GetAuthGameMode<ACricketGameMode>())
	{
		GM->RequestSwing();
	}
}

void ACricketPlayerController::OnBowl()
{
	if (ACricketGameMode* GM = GetWorld()->GetAuthGameMode<ACricketGameMode>())
	{
		GM->RequestDelivery();
	}
}

void ACricketPlayerController::OnRestart()
{
	if (ACricketGameMode* GM = GetWorld()->GetAuthGameMode<ACricketGameMode>())
	{
		GM->RestartMatch();
	}
}
