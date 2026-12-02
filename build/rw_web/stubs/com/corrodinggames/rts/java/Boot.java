package com.corrodinggames.rts.java;

public class Boot {
    private static volatile boolean armed = false;
    private static boolean started = false;
    private static boolean readyLogged = false;
    private static long readyAt = 0L;

    public static void startAsync() {
        if (armed) {
            return;
        }
        armed = true;
        System.out.println("BOOT: armed (will start map on render thread)");
    }

    public static void tick() {
        if (!armed) {
            return;
        }
        if (started) {
            try {
                org.lwjgl.opengl.GL11.glDisable(3089);
            } catch (Throwable throwable) {
            }
            return;
        }
        Main main = Main.m;
        if (main == null || main.j == null || !main.j.r) {
            return;
        }
        com.corrodinggames.rts.gameFramework.l game = com.corrodinggames.rts.gameFramework.l.B();
        if (game == null || game.bX == null) {
            return;
        }
        long now = System.nanoTime();
        if (!readyLogged) {
            readyLogged = true;
            readyAt = now;
            System.out.println("BOOT: engine/game loop ready");
            try {
                game.a(null, new WebScreenStub(), false);
                System.out.println("BOOT: screen stub installed");
            }
            catch (Throwable throwable) {
                System.out.println("BOOT: screen stub failed");
                throwable.printStackTrace();
            }
        }
        started = true;
        try {
            System.out.println("BOOT: starting sandbox map (render thread)");
            game.bQ.aiDifficulty = 0;
            game.bQ.newRender = false;
            game.bQ.shaderEffects = false;
            game.bQ.teamShaders = false;
            com.corrodinggames.rts.appFramework.i.a("maps/skirmish/[z;p10]Crossing Large (10p).tmx", true, 4, 0, true, false);
            game = com.corrodinggames.rts.gameFramework.l.B();
            game.bL.E = false;
            game.bS.y();
            try {
                int tc = com.corrodinggames.rts.game.n.c;
                int revealed = 0;
                for (int t = 0; t < tc; ++t) {
                    com.corrodinggames.rts.game.n team = com.corrodinggames.rts.game.n.k(t);
                    if (team == null || team.N == null) {
                        continue;
                    }
                    byte[][] grid = team.N;
                    for (int i2 = 0; i2 < grid.length; ++i2) {
                        if (grid[i2] == null) {
                            continue;
                        }
                        for (int j2 = 0; j2 < grid[i2].length; ++j2) {
                            grid[i2][j2] = 0;
                        }
                    }
                    ++revealed;
                }
                System.out.println("BOOT: fog cleared teams=" + revealed + "/" + tc);
            }
            catch (Throwable throwable) {
                System.out.println("BOOT: fog clear failed");
                throwable.printStackTrace();
            }
            System.out.println("BOOT: sandbox start requested");
        }
        catch (Throwable throwable) {
            System.out.println("BOOT: sandbox start failed");
            throwable.printStackTrace();
        }
    }
}
