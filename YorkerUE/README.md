# YorkerUE

Playable Unreal Engine 5.9 cricket match.

## What it does

- Pitch, boundary rope, batter, bowler, and fielders
- Batter has pads, helmet, and a bat; the bowler has a bowling arm action
- Bowler runs in, the ball flies and pitches, then the batter can swing
- A swing can miss, score runs, find the rope, or get the batter out
- Fielders chase the ball after a shot
- Two-over innings with a two-wicket limit, then restart with R

Player meshes were built in Blender and live in `Content/Meshes`.

## Run on this machine

This VM has no hardware GPU. Launch with software Vulkan:

```
/home/ubuntu/UnrealEngine-5.9.0/Engine/Binaries/Linux/UnrealEditor \
  /home/ubuntu/YorkerUE/YorkerUE.uproject \
  -game -vulkan -sm5 -AllowSoftwareRendering -AllowCPUDevices \
  -windowed -ResX=1280 -ResY=720
```

Default Vulkan launch refuses the llvmpipe CPU device. SM6 currently crashes in `libvulkan_lvp.so`.
