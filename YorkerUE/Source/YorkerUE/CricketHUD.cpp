#include "CricketHUD.h"
#include "CricketGameMode.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"

void ACricketHUD::DrawHUD()
{
	Super::DrawHUD();

	ACricketGameMode* GM = GetWorld() ? GetWorld()->GetAuthGameMode<ACricketGameMode>() : nullptr;
	if (!GM || !Canvas)
	{
		return;
	}

	const FLinearColor Cream(0.95f, 0.93f, 0.82f);
	const FLinearColor Gold(0.95f, 0.78f, 0.28f);
	const FLinearColor Panel(0.02f, 0.05f, 0.08f, 0.72f);

	DrawRect(Panel, 24.f, 24.f, 620.f, 168.f);
	DrawText(TEXT("YORKER"), Gold, 40.f, 34.f, nullptr, 1.6f);
	DrawText(GM->GetScoreLine(), Cream, 40.f, 72.f, nullptr, 1.25f);
	DrawText(GM->GetStatusLine(), Cream, 40.f, 104.f, nullptr, 1.05f);
	DrawText(GM->GetHelpLine(), FLinearColor(0.75f, 0.82f, 0.9f), 40.f, 136.f, nullptr, 0.95f);

	if (!GM->GetLastBallLine().IsEmpty())
	{
		DrawRect(Panel, 24.f, 206.f, 620.f, 46.f);
		DrawText(GM->GetLastBallLine(), Gold, 40.f, 216.f, nullptr, 1.1f);
	}
}
