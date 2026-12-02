/*
 * Decompiled with CFR 0.152.
 */
package com.corrodinggames.rts.gameFramework.j;

import com.corrodinggames.rts.gameFramework.j.n;
import com.corrodinggames.rts.gameFramework.l;
import java.io.BufferedReader;
import java.io.IOException;
import java.util.ArrayList;

class aa
implements Runnable {
    aa() {
    }

    @Override
    public void run() {
        l.aq();
        l l2 = l.B();
        try {
            ArrayList arrayList = new ArrayList(2);
            n.a(arrayList, "action", "update");
            String string2 = l2.bX.aS;
            if (string2 == null) {
                l.b("startUpdateOnMasterServer", "No game id");
                return;
            }
            n.a(arrayList, "id", string2);
            n.a(arrayList, "private_token", l2.bX.aR);
            if (l.ax()) {
                n.a(arrayList, "check_port", "false");
            }
            n.b(arrayList);
            BufferedReader bufferedReader = n.a(arrayList);
            String string3 = bufferedReader.readLine();
            if (string3 == null || !string3.contains("CORRODINGGAMES")) {
                l.b("startUpdateOnMasterServer", "Error bad header returned from the master server: " + string3);
                return;
            }
            String string4 = bufferedReader.readLine();
            if (!"GAME UPDATED".equals(string4)) {
                l.b("startUpdateOnMasterServer", "Update server response was:" + string4);
            }
        }
        catch (IOException iOException) {
            iOException.printStackTrace();
        }
    }
}

