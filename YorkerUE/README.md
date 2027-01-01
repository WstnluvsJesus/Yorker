# YorkerUE

Playable Unreal Engine 5.9 cricket match.

## What it does

- Pitch, batter, and bowler on a simple ground
- Bowler runs in and delivers the ball
- Space or click swings the bat
- Timing decides runs
- Missed swings can be caught; balls that hit the stumps are bowled
- Two-over innings with a two-wicket limit, then restart with R

## Run on this machine

This VM has no hardware GPU. Launch with software Vulkan:

```
/home/ubuntu/UnrealEngine-5.9.0/Engine/Binaries/Linux/UnrealEditor \
  /home/ubuntu/YorkerUE/YorkerUE.uproject \
  -game -vulkan -sm5 -AllowSoftwareRendering -AllowCPUDevices \
  -windowed -ResX=1280 -ResY=720
```

Default Vulkan launch refuses the llvmpipe CPU device. SM6 currently crashes in `libvulkan_lvp.so`.
