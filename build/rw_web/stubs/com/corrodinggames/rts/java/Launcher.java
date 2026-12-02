package com.corrodinggames.rts.java;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class Launcher {
    private static void deleteRecursive(File file) {
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) {
                deleteRecursive(child);
            }
        }
        file.delete();
    }

    public static void main(String[] args) throws Exception {
        File marker = new File("/files/.rw_assets_v6");
        if (!marker.exists()) {
            deleteRecursive(new File("/files/assets"));
            System.out.println("LAUNCHER: extracting game assets to /files ...");
            ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(System.getProperty("rw.assets", "/app/game-assets.zip"))));
            byte[] buffer = new byte[65536];
            int count = 0;
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                File out = new File("/files/" + entry.getName());
                if (entry.isDirectory()) {
                    out.mkdirs();
                    continue;
                }
                File parent = out.getParentFile();
                if (parent != null) {
                    parent.mkdirs();
                }
                FileOutputStream fos = new FileOutputStream(out);
                int n;
                while ((n = zis.read(buffer)) > 0) {
                    fos.write(buffer, 0, n);
                }
                fos.close();
                zis.closeEntry();
                ++count;
                if (count % 200 == 0) {
                    System.out.println("LAUNCHER: extracted " + count + " files");
                }
            }
            zis.close();
            marker.getParentFile().mkdirs();
            FileOutputStream markerOut = new FileOutputStream(marker);
            markerOut.write('1');
            markerOut.close();
            System.out.println("LAUNCHER: extracted " + count + " files total");
        } else {
            System.out.println("LAUNCHER: game assets already extracted");
        }
        for (String stale : new String[]{"/files/preferences.ini", "/files/crashes.txt", "/files/lastrun.log"}) {
            new File(stale).delete();
        }
        deleteRecursive(new File("/files/assets/builtin_mods"));
        deleteRecursive(new File("/files/assets/builtin_mods_enabled"));
        deleteRecursive(new File("/files/cache"));
        System.out.println("LAUNCHER: starting Rusted Warfare main");
        try {
            Main.main(args);
            System.out.println("LAUNCHER: Main.main returned");
        } catch (Throwable throwable) {
            System.out.println("LAUNCHER: Main.main threw");
            throwable.printStackTrace();
            throw throwable;
        }
        if (System.getProperty("rw.debug.watchdog") != null) {
            Thread watchdog = new Thread(new Runnable() {
                @Override
                public void run() {
                    while (true) {
                        try {
                            Thread.sleep(30000L);
                        } catch (InterruptedException ignored) {
                        }
                        System.out.println("WATCHDOG -----");
                        for (java.util.Map.Entry<Thread, StackTraceElement[]> entry : Thread.getAllStackTraces().entrySet()) {
                            Thread thread = entry.getKey();
                            if (thread == Thread.currentThread()) {
                                continue;
                            }
                            StackTraceElement[] stack = entry.getValue();
                            if (stack.length == 0) {
                                continue;
                            }
                            System.out.println("WATCHDOG thread " + thread.getName() + " " + thread.getState());
                            for (int i = 0; i < Math.min(18, stack.length); ++i) {
                                System.out.println("  at " + stack[i]);
                            }
                        }
                    }
                }
            });
            watchdog.setDaemon(true);
            watchdog.start();
        }
    }
}
