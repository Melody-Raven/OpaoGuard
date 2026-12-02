package com.corrodinggames.librocket.scripts;

public class ScriptEngine {
    private static final ScriptEngine INSTANCE = new ScriptEngine();

    public static ScriptEngine getInstance() {
        return INSTANCE;
    }

    public static ScriptEngine createScriptEngine(Object object) {
        return INSTANCE;
    }

    public Root getRoot() {
        return null;
    }

    public void addScriptToQueue(String string2) {
    }

    public void addScriptToQueueIfNotAlreadyQueued(String string2) {
    }

    public void addRunnableToQueue(Runnable runnable) {
    }

    public void update(float f2) {
    }

    public void checkForErrors() {
    }

    public static void checkThreadAccess() {
    }

    public static void throwDelayedException(String string2, Throwable throwable) {
        if (throwable != null) {
            throwable.printStackTrace();
        }
    }
}
