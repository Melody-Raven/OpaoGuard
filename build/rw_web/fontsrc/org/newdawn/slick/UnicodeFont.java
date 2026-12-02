package org.newdawn.slick;

import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.FileWriter;
import java.io.PrintWriter;
import java.util.ArrayList;
import java.util.List;
import javax.imageio.ImageIO;

public class UnicodeFont implements org.newdawn.slick.Font {
    private final java.awt.Font awtFont;
    private final int size;
    private final boolean bold;
    private final List effects = new ArrayList();
    private AngelCodeFont delegate;

    public UnicodeFont(java.awt.Font font) {
        this.awtFont = font;
        this.size = Math.max(8, font.getSize());
        this.bold = font.isBold() || (font.getFontName() != null && font.getFontName().toLowerCase().contains("bold"));
    }

    public UnicodeFont(java.awt.Font font, String ignored) {
        this(font);
    }

    public UnicodeFont(java.awt.Font font, int size, boolean bold, boolean italic) {
        this.awtFont = font.deriveFont(bold ? java.awt.Font.BOLD : java.awt.Font.PLAIN, (float)size);
        this.size = size;
        this.bold = bold;
    }

    public void addGlyphs(int startCodePoint, int endCodePoint) {
    }

    public void addGlyphs(String text) {
    }

    public void addAsciiGlyphs() {
    }

    public void addNeheGlyphs() {
    }

    public boolean loadGlyphs() throws SlickException {
        this.ensureDelegate();
        return true;
    }

    public boolean loadGlyphs(int count) throws SlickException {
        this.ensureDelegate();
        return true;
    }

    public void clearGlyphs() {
    }

    public void destroy() {
    }

    public List getGlyphPages() {
        return new ArrayList();
    }

    public List getEffects() {
        return this.effects;
    }

    public java.awt.Font getFont() {
        return this.awtFont;
    }

    public int getWidth(String text) {
        this.ensureDelegate();
        return this.delegate.getWidth(text);
    }

    public int getHeight(String text) {
        this.ensureDelegate();
        return this.delegate.getHeight(text);
    }

    public int getLineHeight() {
        this.ensureDelegate();
        return this.delegate.getLineHeight();
    }

    public int getAscent() {
        return this.awtFont.getSize();
    }

    public int getDescent() {
        return 0;
    }

    public int getLeading() {
        return 0;
    }

    public int getSpaceWidth() {
        return this.getWidth(" ");
    }

    public int getYOffset(String text) {
        return 0;
    }

    public void drawString(float x, float y, String text) {
        this.drawString(x, y, text, org.newdawn.slick.Color.white);
    }

    public void drawString(float x, float y, String text, org.newdawn.slick.Color color) {
        this.drawString(x, y, text, color, 0, text.length() - 1);
    }

    public void drawString(float x, float y, String text, org.newdawn.slick.Color color, int startIndex, int endIndex) {
        this.ensureDelegate();
        this.delegate.drawString(x, y, text, color, startIndex, endIndex);
    }

    public void drawString(float x, float y, String text, org.newdawn.slick.Color color, int startIndex, int endIndex, boolean cached) {
        this.drawString(x, y, text, color, startIndex, endIndex);
    }

    public boolean isCaching() {
        return false;
    }

    public void setDisplayListCaching(boolean caching) {
    }

    public void setGlyphPageWidth(int width) {
    }

    public void setGlyphPageHeight(int height) {
    }

    public int getGlyphPageWidth() {
        return 512;
    }

    public int getGlyphPageHeight() {
        return 512;
    }

    public void setPaddingTop(int value) {
    }

    public void setPaddingLeft(int value) {
    }

    public void setPaddingBottom(int value) {
    }

    public void setPaddingRight(int value) {
    }

    public void setPaddingAdvanceX(int value) {
    }

    public void setPaddingAdvanceY(int value) {
    }

    public int getPaddingTop() {
        return 0;
    }

    public int getPaddingLeft() {
        return 0;
    }

    public int getPaddingBottom() {
        return 0;
    }

    public int getPaddingRight() {
        return 0;
    }

    public int getPaddingAdvanceX() {
        return 0;
    }

    public int getPaddingAdvanceY() {
        return 0;
    }

    public String getFontFile() {
        return null;
    }

    private synchronized void ensureDelegate() {
        if (this.delegate != null) {
            return;
        }
        try {
            String key = "pre_" + this.size + (this.bold ? "b" : "");
            File fnt = new File("/files/font/" + key + ".fnt");
            File png = new File("/files/font/" + key + ".png");
            int useSize = this.size;
            if (!fnt.exists()) {
                for (int delta = 1; delta <= 48 && !fnt.exists(); ++delta) {
                    int[] candidates = new int[]{this.size - delta, this.size + delta};
                    for (int candidate : candidates) {
                        if (candidate < 8 || candidate > 48) {
                            continue;
                        }
                        String altKey = "pre_" + candidate + (this.bold ? "b" : "");
                        File altFnt = new File("/files/font/" + altKey + ".fnt");
                        if (altFnt.exists()) {
                            fnt = altFnt;
                            png = new File("/files/font/" + altKey + ".png");
                            useSize = candidate;
                            break;
                        }
                    }
                }
            }
            if (!fnt.exists()) {
                java.awt.Font baseFont;
                try {
                    String base = "/files/font/" + (this.bold ? "Roboto-Bold.ttf" : "Roboto-Regular.ttf");
                    baseFont = java.awt.Font.createFont(java.awt.Font.TRUETYPE_FONT, new File(base));
                } catch (Throwable t) {
                    baseFont = this.awtFont;
                }
                generateFont(baseFont.deriveFont((float)useSize), useSize, fnt, png);
            }
            this.delegate = new AngelCodeFont(fnt.getAbsolutePath(), png.getAbsolutePath());
        } catch (Throwable t) {
            throw new RuntimeException("Failed to build web font", t);
        }
    }

    private static void generateFont(java.awt.Font font, int size, File fnt, File png) throws Exception {
        BufferedImage tmp = new BufferedImage(1, 1, BufferedImage.TYPE_INT_ARGB);
        Graphics2D measure = tmp.createGraphics();
        measure.setFont(font);
        FontMetrics fm = measure.getFontMetrics();
        measure.dispose();
        int lineHeight = Math.max(1, fm.getHeight());
        int ascent = fm.getAscent();
        int atlasW = 1024;
        int atlasH = 1024;
        BufferedImage img = new BufferedImage(atlasW, atlasH, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = img.createGraphics();
        g.setFont(font);
        g.setColor(java.awt.Color.WHITE);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        StringBuilder chars = new StringBuilder();
        int count = 0;
        int x = 0;
        int y = 0;
        for (int code = 32; code < 127; ++code) {
            int w = Math.max(1, fm.charWidth((char)code));
            if (x + w + 2 > atlasW) {
                x = 0;
                y += lineHeight + 1;
            }
            if (y + lineHeight > atlasH) {
                break;
            }
            g.drawString(String.valueOf((char)code), x, y + ascent);
            chars.append("char id=").append(code)
                 .append(" x=").append(x)
                 .append(" y=").append(y)
                 .append(" width=").append(w)
                 .append(" height=").append(lineHeight)
                 .append(" xoffset=0 yoffset=0 xadvance=").append(w)
                 .append(" page=0 chnl=15\n");
            ++count;
            x += w + 2;
        }
        g.dispose();
        ImageIO.write(img, "png", png);
        PrintWriter pw = new PrintWriter(new FileWriter(fnt));
        pw.println("info face=\"web\" size=" + size + " bold=0 italic=0 charset=\"\" unicode=1 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=0,0");
        pw.println("common lineHeight=" + lineHeight + " base=" + ascent + " scaleW=" + atlasW + " scaleH=" + atlasH + " pages=1 packed=0 alphaChnl=1 redChnl=0 greenChnl=0 blueChnl=0");
        pw.println("page id=0 file=\"" + png.getName() + "\"");
        pw.println("chars count=" + count);
        pw.print(chars.toString());
        pw.close();
    }
}
