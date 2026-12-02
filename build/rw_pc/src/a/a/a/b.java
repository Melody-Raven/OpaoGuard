/*
 * Decompiled with CFR 0.152.
 */
package a.a.a;

import a.a.a.h;

public class b
extends h {
    private byte[] a;

    protected b() {
    }

    public b(int n2, int n3, byte[] byArray, int n4, int n5) {
        this.a(64, n2, 6);
        this.a(n3);
        this.a = new byte[n5];
        System.arraycopy(byArray, n4, this.a, 0, n5);
    }

    @Override
    public int b() {
        return this.a.length + super.b();
    }

    @Override
    public String a() {
        return "DAT";
    }

    public byte[] c() {
        return this.a;
    }

    @Override
    public byte[] d() {
        byte[] byArray = super.d();
        System.arraycopy(this.a, 0, byArray, 6, this.a.length);
        return byArray;
    }

    @Override
    public void a(byte[] byArray, int n2, int n3) {
        super.a(byArray, n2, n3);
        this.a = new byte[n3 - 6];
        System.arraycopy(byArray, n2 + 6, this.a, 0, this.a.length);
    }
}

