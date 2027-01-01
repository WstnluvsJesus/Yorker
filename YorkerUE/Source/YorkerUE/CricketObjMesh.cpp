#include "CricketObjMesh.h"
#include "ProceduralMeshComponent.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

bool LoadCricketObjMesh(UProceduralMeshComponent* MeshComp, const FString& FileName)
{
	if (!MeshComp)
	{
		return false;
	}

	const FString Path = FPaths::ProjectContentDir() / TEXT("Meshes") / FileName;
	FString Text;
	if (!FFileHelper::LoadFileToString(Text, *Path))
	{
		UE_LOG(LogTemp, Warning, TEXT("Yorker mesh missing: %s"), *Path);
		return false;
	}

	TArray<FVector> Positions;
	TArray<FVector> Normals;
	TArray<FVector> Vertices;
	TArray<int32> Triangles;
	TArray<FVector> VertexNormals;
	TArray<FVector2D> UV0;
	TArray<FLinearColor> Colors;
	TArray<FProcMeshTangent> Tangents;

	TArray<FString> Lines;
	Text.ParseIntoArrayLines(Lines);
	for (const FString& Line : Lines)
	{
		if (Line.StartsWith(TEXT("v ")))
		{
			TArray<FString> Parts;
			Line.ParseIntoArrayWS(Parts);
			if (Parts.Num() >= 4)
			{
				Positions.Add(FVector(FCString::Atof(*Parts[1]), FCString::Atof(*Parts[2]), FCString::Atof(*Parts[3])));
			}
		}
		else if (Line.StartsWith(TEXT("vn ")))
		{
			TArray<FString> Parts;
			Line.ParseIntoArrayWS(Parts);
			if (Parts.Num() >= 4)
			{
				Normals.Add(FVector(FCString::Atof(*Parts[1]), FCString::Atof(*Parts[2]), FCString::Atof(*Parts[3])));
			}
		}
		else if (Line.StartsWith(TEXT("f ")))
		{
			TArray<FString> Parts;
			Line.ParseIntoArrayWS(Parts);
			if (Parts.Num() < 4)
			{
				continue;
			}

			TArray<int32> FaceVerts;
			TArray<int32> FaceNormals;
			for (int32 i = 1; i < Parts.Num(); ++i)
			{
				TArray<FString> Bits;
				Parts[i].ParseIntoArray(Bits, TEXT("/"), false);
				const int32 PosIndex = Bits.Num() > 0 ? FCString::Atoi(*Bits[0]) - 1 : INDEX_NONE;
				const int32 NrmIndex = Bits.Num() > 2 && !Bits[2].IsEmpty() ? FCString::Atoi(*Bits[2]) - 1 : INDEX_NONE;
				if (!Positions.IsValidIndex(PosIndex))
				{
					continue;
				}
				FaceVerts.Add(PosIndex);
				FaceNormals.Add(NrmIndex);
			}

			for (int32 i = 1; i + 1 < FaceVerts.Num(); ++i)
			{
				const int32 Corners[3] = { 0, i, i + 1 };
				for (int32 Corner : Corners)
				{
					const int32 NewIndex = Vertices.Num();
					Vertices.Add(Positions[FaceVerts[Corner]]);
					const int32 NrmIndex = FaceNormals[Corner];
					VertexNormals.Add(Normals.IsValidIndex(NrmIndex) ? Normals[NrmIndex] : FVector::UpVector);
					UV0.Add(FVector2D::ZeroVector);
					Colors.Add(FLinearColor::White);
					Tangents.Add(FProcMeshTangent(1.f, 0.f, 0.f));
					Triangles.Add(NewIndex);
				}
			}
		}
	}

	if (Vertices.Num() < 3 || Triangles.Num() < 3)
	{
		UE_LOG(LogTemp, Warning, TEXT("Yorker mesh empty: %s"), *Path);
		return false;
	}

	MeshComp->ClearAllMeshSections();
	MeshComp->CreateMeshSection_LinearColor(0, Vertices, Triangles, VertexNormals, UV0, Colors, Tangents, false);
	MeshComp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	UE_LOG(LogTemp, Display, TEXT("Yorker loaded mesh %s (%d verts)"), *FileName, Vertices.Num());
	return true;
}
