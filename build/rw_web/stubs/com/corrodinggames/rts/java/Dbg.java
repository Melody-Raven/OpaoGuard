package com.corrodinggames.rts.java;

import java.nio.ByteBuffer;
import org.lwjgl.opengl.GL11;

public class Dbg {
    private static int frames = 0;
    private static long t0 = 0L;
    private static int worldFrames = 0;

    public static void sample(String tag) {
        try {
            int w = 800;
            int h = 600;
            ByteBuffer buf = ByteBuffer.allocateDirect(w * h * 4);
            GL11.glReadPixels(0, 0, w, h, GL11.GL_RGBA, GL11.GL_UNSIGNED_BYTE, buf);
            StringBuilder sb = new StringBuilder(tag + " ");
            for (int gy = 0; gy < 6; ++gy) {
                for (int gx = 0; gx < 8; ++gx) {
                    int sx = gx * w / 8;
                    int sy = gy * h / 6;
                    long r = 0L, g = 0L, b = 0L;
                    int cnt = 0;
                    for (int y = sy; y < sy + h / 6; y += 9) {
                        for (int x = sx; x < sx + w / 8; x += 9) {
                            int i = (y * w + x) * 4;
                            r += buf.get(i) & 255;
                            g += buf.get(i + 1) & 255;
                            b += buf.get(i + 2) & 255;
                            ++cnt;
                        }
                    }
                    sb.append(String.format("%02x%02x%02x", r / cnt, g / cnt, b / cnt));
                }
                sb.append(' ');
            }
            System.out.println(sb.toString());
        } catch (Throwable t) {
            System.out.println(tag + " failed " + t);
        }
    }

    public static void world() {
        ++worldFrames;
        if (worldFrames != 5 && worldFrames != 10 && worldFrames != 20 && worldFrames != 40 && worldFrames != 80) {
            return;
        }
        try {
            java.nio.IntBuffer vp = java.nio.ByteBuffer.allocateDirect(64).order(java.nio.ByteOrder.nativeOrder()).asIntBuffer();
            GL11.glGetInteger(GL11.GL_VIEWPORT, vp);
            java.nio.IntBuffer sb = java.nio.ByteBuffer.allocateDirect(64).order(java.nio.ByteOrder.nativeOrder()).asIntBuffer();
            GL11.glGetInteger(GL11.GL_SCISSOR_BOX, sb);
            java.nio.IntBuffer fb = java.nio.ByteBuffer.allocateDirect(64).order(java.nio.ByteOrder.nativeOrder()).asIntBuffer();
            GL11.glGetInteger(36006, fb);
            com.corrodinggames.rts.gameFramework.l g = com.corrodinggames.rts.gameFramework.l.B();
            String ck = "null";
            if (g != null && g.cK != null) {
                ck = String.valueOf(g.cK);
            }
            System.out.println("DBGSTATE depth=" + GL11.glIsEnabled(GL11.GL_DEPTH_TEST)
                + " blend=" + GL11.glIsEnabled(GL11.GL_BLEND)
                + " scissor=" + GL11.glIsEnabled(GL11.GL_SCISSOR_TEST)
                + " cull=" + GL11.glIsEnabled(GL11.GL_CULL_FACE)
                + " tex2d=" + GL11.glIsEnabled(GL11.GL_TEXTURE_2D)
                + " vp=" + vp.get(0) + "," + vp.get(1) + "," + vp.get(2) + "," + vp.get(3)
                + " sbox=" + sb.get(0) + "," + sb.get(1) + "," + sb.get(2) + "," + sb.get(3)
                + " fbo=" + fb.get(0)
                + " cam=" + (g != null ? g.cy : -1.0f) + "," + (g != null ? g.cz : -1.0f) + " zoom=" + (g != null ? g.cX : -1.0f)
                + " cl=" + (g != null ? g.cl : -1.0f) + " cm=" + (g != null ? g.cm : -1.0f)
                + " cK=" + ck);
        } catch (Throwable t) {
            System.out.println("DBGSTATE failed " + t);
        }
        sample("DBGWORLD" + worldFrames);
    }

    private static int texId = -1;

    private static void drawTextureQuad() {
        if (texId < 0) {
            texId = GL11.glGenTextures();
            GL11.glBindTexture(GL11.GL_TEXTURE_2D, texId);
            ByteBuffer px = ByteBuffer.allocateDirect(16);
            px.put((byte)255).put((byte)0).put((byte)0).put((byte)255);
            px.put((byte)0).put((byte)255).put((byte)0).put((byte)255);
            px.put((byte)0).put((byte)0).put((byte)255).put((byte)255);
            px.put((byte)255).put((byte)255).put((byte)0).put((byte)255);
            px.flip();
            GL11.glTexImage2D(GL11.GL_TEXTURE_2D, 0, GL11.GL_RGBA, 2, 2, 0, GL11.GL_RGBA, GL11.GL_UNSIGNED_BYTE, px);
            GL11.glTexParameteri(GL11.GL_TEXTURE_2D, GL11.GL_TEXTURE_MIN_FILTER, GL11.GL_NEAREST);
            GL11.glTexParameteri(GL11.GL_TEXTURE_2D, GL11.GL_TEXTURE_MAG_FILTER, GL11.GL_NEAREST);
        }
        GL11.glEnable(GL11.GL_TEXTURE_2D);
        GL11.glBindTexture(GL11.GL_TEXTURE_2D, texId);
        GL11.glColor4f(1.0f, 1.0f, 1.0f, 1.0f);
        GL11.glBegin(GL11.GL_QUADS);
        GL11.glTexCoord2f(0.0f, 0.0f);
        GL11.glVertex2f(300.0f, 50.0f);
        GL11.glTexCoord2f(1.0f, 0.0f);
        GL11.glVertex2f(500.0f, 50.0f);
        GL11.glTexCoord2f(1.0f, 1.0f);
        GL11.glVertex2f(500.0f, 250.0f);
        GL11.glTexCoord2f(0.0f, 1.0f);
        GL11.glVertex2f(300.0f, 250.0f);
        GL11.glEnd();
        GL11.glDisable(GL11.GL_TEXTURE_2D);
    }

    private static int engineCalls = 0;
    private static int worldEntries = 0;

    public static void engine() {
        ++engineCalls;
        if (engineCalls == 1 || engineCalls % 100 == 0) {
            com.corrodinggames.rts.gameFramework.l g = com.corrodinggames.rts.gameFramework.l.B();
            System.out.println("DBGENGINE " + engineCalls + " bG=" + (g != null && g.bG) + " dv=" + (g != null && g.dv));
        }
    }

    public static void worldEntry() {
        ++worldEntries;
        try {
            GL11.glMatrixMode(GL11.GL_PROJECTION);
            GL11.glPushMatrix();
            GL11.glLoadIdentity();
            GL11.glOrtho(0.0, 1024.0, 0.0, 1024.0, -1.0, 1.0);
            GL11.glMatrixMode(GL11.GL_MODELVIEW);
            GL11.glPushMatrix();
            GL11.glLoadIdentity();
            GL11.glDisable(GL11.GL_TEXTURE_2D);
            GL11.glDisable(GL11.GL_BLEND);
            GL11.glColor4f(1.0f, 0.0f, 1.0f, 1.0f);
            GL11.glBegin(GL11.GL_QUADS);
            GL11.glVertex2f(0.0f, 0.0f);
            GL11.glVertex2f(1024.0f, 0.0f);
            GL11.glVertex2f(1024.0f, 1024.0f);
            GL11.glVertex2f(0.0f, 1024.0f);
            GL11.glEnd();
            GL11.glColor4f(1.0f, 1.0f, 1.0f, 1.0f);
            GL11.glMatrixMode(GL11.GL_PROJECTION);
            GL11.glPopMatrix();
            GL11.glMatrixMode(GL11.GL_MODELVIEW);
            GL11.glPopMatrix();
        } catch (Throwable t) {
            System.out.println("DBGMAGENTA failed " + t);
        }
    }

    public static void frame() {
        frames++;
        long now = System.nanoTime();
        if (t0 == 0L) {
            t0 = now;
        }
        if (frames % 10 == 0) {
            com.corrodinggames.rts.gameFramework.l g = com.corrodinggames.rts.gameFramework.l.B();
            String extra = "";
            if (g != null && g.bO instanceof com.corrodinggames.rts.java.e) {
                com.corrodinggames.rts.java.e r = (com.corrodinggames.rts.java.e)g.bO;
                extra = " gfx=" + (r.f == null ? "null" : "ok") + " enabled=" + r.a;
                if (r.f != null) {
                    extra += " clip=" + (r.f.getClip() == null ? "none" : String.valueOf(r.f.getClip()));
                }
            }
            System.out.println("DBGTICK " + frames + " t=" + ((now - t0) / 1000000L)
                + " bG=" + (g != null && g.bG)
                + " dv=" + (g != null && g.dv)
                + " aq=" + (g != null && g.aq)
                + " aoNull=" + (g == null || g.ao == null)
                + " bO=" + (g == null || g.bO == null ? "null" : g.bO.getClass().getName())
                + extra);
        }
        if (frames >= 12) {
            try {
                if (frames == 12 || frames % 20 == 0) {
                    java.nio.IntBuffer vp = java.nio.ByteBuffer.allocateDirect(64).order(java.nio.ByteOrder.nativeOrder()).asIntBuffer();
                    GL11.glGetInteger(GL11.GL_VIEWPORT, vp);
                    System.out.println("DBGVP " + vp.get(0) + "," + vp.get(1) + "," + vp.get(2) + "," + vp.get(3));
                }
            } catch (Throwable t) {
                System.out.println("DBGQUAD failed " + t);
            }
        }
        if (frames != 5 && frames != 10 && frames != 20 && frames != 40 && frames != 80 && frames != 160) {
            return;
        }
        sample("DBGFRAME" + frames);
    }
}
