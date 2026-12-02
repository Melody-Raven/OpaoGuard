/*
 * Decompiled with CFR 0.152.
 */
package com.corrodinggames.rts.game.units.custom.logicBooleans;

import com.corrodinggames.rts.game.units.custom.l;
import com.corrodinggames.rts.game.units.custom.logicBooleans.BooleanParseException;
import com.corrodinggames.rts.game.units.custom.logicBooleans.CompareJoinerBoolean$CompareEqualBoolean;
import com.corrodinggames.rts.game.units.custom.logicBooleans.CompareJoinerBoolean$CompareNotEqualBoolean;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBoolean;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBoolean$JoinerBoolean;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBoolean$NotBoolean;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBoolean$ReturnType;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBoolean$StaticValueBoolean;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBooleanLoader$ArrayContextReader;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBooleanLoader$DefaultContextReader;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBooleanLoader$LogicBooleanContext;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBooleanLoader$ParameterMapping;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBooleanLoader$ParameterMapping$FieldOrMethod;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicBooleanLoader$VoidContextReader;
import com.corrodinggames.rts.game.units.custom.logicBooleans.LogicString$StaticString;
import com.corrodinggames.rts.game.units.custom.logicBooleans.UnitReference;
import com.corrodinggames.rts.gameFramework.f;
import com.corrodinggames.rts.gameFramework.utility.al;
import com.corrodinggames.rts.gameFramework.utility.m;
import java.lang.reflect.InvocationTargetException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class LogicBooleanLoader {
    public static final boolean TRACE = false;
    static Pattern patternSingleQuote = Pattern.compile("'(.*)'");
    static Pattern patternDoubleQuote = Pattern.compile("\"(.*)\"");
    static Pattern patternInteger = Pattern.compile("(-?\\d*)");
    static Pattern patternFloat = Pattern.compile("(-?\\d*\\.\\d*)");
    static final LogicBooleanLoader$LogicBooleanContext defaultContextReader = new LogicBooleanLoader$DefaultContextReader();
    static final LogicBooleanLoader$LogicBooleanContext voidContextReader = new LogicBooleanLoader$VoidContextReader(null);
    static final LogicBooleanLoader$LogicBooleanContext voidNumberContextReader = new LogicBooleanLoader$VoidContextReader("Number");
    static final LogicBooleanLoader$LogicBooleanContext voidBoolContextReader = new LogicBooleanLoader$VoidContextReader("Bool");
    static final LogicBooleanLoader$LogicBooleanContext voidArrayContextReader = new LogicBooleanLoader$VoidContextReader("Array element");
    static final LogicBooleanLoader$LogicBooleanContext numberArrayContextReader = new LogicBooleanLoader$ArrayContextReader(LogicBoolean$ReturnType.numberArray);
    static final LogicBooleanLoader$LogicBooleanContext boolArrayContextReader = new LogicBooleanLoader$ArrayContextReader(LogicBoolean$ReturnType.boolArray);
    static final LogicBooleanLoader$LogicBooleanContext unitArrayContextReader = new LogicBooleanLoader$ArrayContextReader(LogicBoolean$ReturnType.unitArray);

    public static boolean isEmptyIgnoringPlusMinus(String string2) {
        for (int i2 = 0; i2 < string2.length(); ++i2) {
            char c2 = string2.charAt(i2);
            if (c2 == '-' || c2 == '+' || c2 == ' ') continue;
            return false;
        }
        return true;
    }

    public static LogicBoolean parseNumberBlock(l l2, String string2) {
        LogicBoolean logicBoolean = LogicBooleanLoader.parseBooleanBlock(l2, string2, false);
        if (logicBoolean != null && logicBoolean.getReturnType() != LogicBoolean$ReturnType.number) {
            throw new RuntimeException("Expected number for: '" + string2 + "' got a " + (Object)((Object)logicBoolean.getReturnType()) + " type");
        }
        return logicBoolean;
    }

    /*
     * WARNING - void declaration
     */
    public static LogicBoolean parseBooleanBlock(l l2, String string2, boolean bl2) {
        Object object;
        Object object2;
        int n2;
        Object object3;
        int n3 = al.a(string2);
        if (n3 != 0) {
            if (n3 > 0) {
                throw new RuntimeException("Brackets unbalanced for: '" + string2 + "'. A '(' was not closed.");
            }
            if (n3 < 0) {
                throw new RuntimeException("Brackets unbalanced for: '" + string2 + "'. Too many ')'.");
            }
        }
        string2 = string2.trim();
        if ((string2 = LogicBooleanLoader.breakOuterLayerBrackets(string2)).length() > 1 && string2.charAt(0) == '-') {
            boolean bl3 = false;
            for (int i2 = 1; i2 < string2.length(); ++i2) {
                char c2 = string2.charAt(i2);
                if (c2 == ' ') continue;
                bl3 = !Character.isDigit(c2);
            }
            if (bl3) {
                string2 = "0" + string2;
            }
        }
        String string3 = string2.toLowerCase(Locale.ROOT);
        String[] stringArray = new String[]{"==", "!=", "<=", ">=", "<", ">"};
        String[] stringArray2 = new String[]{"or", "and", "==", "!=", "<=", ">=", "<", ">", "%", "-", "+", "*", "/", "="};
        for (String string4 : stringArray2) {
            Object object4;
            void object42;
            if (!f.c(string3, string4)) continue;
            boolean bl3 = false;
            boolean bl4 = false;
            if (string4.equals("and") || string4.equals("or")) {
                bl3 = true;
                bl4 = true;
            }
            if (string4.equals("<>")) {
                String i4;
                int n4 = al.a(string2, 0, stringArray);
                object3 = new ArrayList<String>();
                ((ArrayList)object3).add(string2.substring(0, n4));
                int logicBoolean = n4 + 2;
                if (logicBoolean > string2.length() - 1) {
                    logicBoolean = string2.length() - 1;
                }
                if (!(i4 = string2.substring(n4, logicBoolean)).endsWith("=")) {
                    i4 = i4.substring(0, 1);
                }
                ((ArrayList)object3).add(string2.substring(n4 + i4.length()));
                String string5 = i4;
            } else {
                object3 = bl4 ? al.a(string2, string4, bl3, true) : al.a(string2, string4, bl3, false);
            }
            if (((ArrayList)object3).size() == 1) continue;
            if (object42.equals("=")) {
                throw new RuntimeException("Unexpected assignment operator: '=', use '==' for comparison");
            }
            if (((String)((ArrayList)object3).get(0)).equals("") && ((ArrayList)object3).size() == 2 && (object42.equals("+") || object42.equals("-"))) continue;
            ArrayList<Object> arrayList = new ArrayList<Object>();
            LogicBoolean$JoinerBoolean logicBoolean$JoinerBoolean = LogicBoolean$JoinerBoolean.getNewJoiner((String)object42);
            boolean logicBoolean$ReturnType = logicBoolean$JoinerBoolean.requireBooleanChildren();
            if (logicBoolean$ReturnType && (logicBoolean$JoinerBoolean instanceof CompareJoinerBoolean$CompareNotEqualBoolean || logicBoolean$JoinerBoolean instanceof CompareJoinerBoolean$CompareEqualBoolean)) {
                com.corrodinggames.rts.gameFramework.l.e(logicBoolean$JoinerBoolean.type() + " was set to require boolean. Workaround triggered. requireBooleanChildren:" + logicBoolean$JoinerBoolean.requireBooleanChildren());
                logicBoolean$ReturnType = false;
            }
            n2 = 0;
            int string12 = -1;
            if (object42.equals("+") || object42.equals("-")) {
                boolean string9 = false;
                object2 = ((ArrayList)object3).iterator();
                while (object2.hasNext()) {
                    object4 = (String)object2.next();
                    boolean bl5 = LogicBooleanLoader.isEmptyIgnoringPlusMinus((String)object4);
                    if (!bl5) continue;
                    string9 = true;
                    break;
                }
                if (string9) {
                    object2 = new ArrayList();
                    object4 = "";
                    Iterator iterator = ((ArrayList)object3).iterator();
                    while (iterator.hasNext()) {
                        String string6 = (String)iterator.next();
                        if (LogicBooleanLoader.isEmptyIgnoringPlusMinus(string6)) {
                            object4 = (String)object4 + string6 + (String)object42;
                            continue;
                        }
                        if (!((String)object4).equals("")) {
                            string6 = (String)object4 + string6;
                            object4 = "";
                        }
                        ((ArrayList)object2).add(string6);
                    }
                    if (!((String)object4).equals("")) {
                        throw new RuntimeException("Unexpected empty last element using: " + (String)object42);
                    }
                    object3 = object2;
                }
            }
            if (((ArrayList)object3).size() == 1) continue;
            Iterator string11 = ((ArrayList)object3).iterator();
            while (string11.hasNext()) {
                object2 = (String)string11.next();
                ++string12;
                if (((String)object2).equals("")) {
                    if (string12 == 0) {
                        throw new RuntimeException("Unexpected empty element before: " + (String)object42);
                    }
                    throw new RuntimeException("Unexpected empty element after: " + (String)object42);
                }
                object4 = LogicBooleanLoader.parseBooleanBlock(l2, (String)object2, logicBoolean$ReturnType);
                if (object4 == null) {
                    throw new RuntimeException("null on:'" + string2 + "'");
                }
                arrayList.add(object4);
            }
            logicBoolean$JoinerBoolean.children = arrayList.toArray(new LogicBoolean[0]);
            return logicBoolean$JoinerBoolean.validateAndOptimize((String)object42, "", string2, null, bl2);
        }
        if (string3.startsWith("not ")) {
            object = string2.substring("not ".length());
            LogicBoolean logicBoolean = LogicBooleanLoader.parseBooleanBlock(l2, (String)object, true);
            LogicBoolean$NotBoolean logicBoolean$NotBoolean = new LogicBoolean$NotBoolean(logicBoolean);
            return logicBoolean$NotBoolean.validateAndOptimize("not", "", (String)object, null, bl2);
        }
        if (string2.length() > 0) {
            object = string2;
            if (((String)object).startsWith("+")) {
                object = ((String)object).substring(1).trim();
            }
            if (f.r((String)(object = al.c((String)object)))) {
                if (bl2) {
                    throw new RuntimeException("Expected a boolean type here, not number: " + (String)object);
                }
                return LogicBoolean$StaticValueBoolean.getStaticNumber((String)object);
            }
            String string6 = f.p(string2);
            if (string6 != null) {
                if (bl2) {
                    throw new RuntimeException("Expected a boolean type here, not string: " + string2);
                }
                return new LogicString$StaticString(string6);
            }
        }
        boolean bl9 = false;
        int n7 = 0;
        if (string2.startsWith("self.")) {
            string2 = string2.substring("self.".length());
            bl9 = true;
        }
        String[] stringArray3 = al.b(string2, ".", false);
        m m2 = new m();
        Object object5 = null;
        String string7 = null;
        object3 = defaultContextReader;
        Object object6 = null;
        for (int i2 = 0; i2 < stringArray3.length; ++i2) {
            String string8;
            if (object6 != null) {
                string8 = object6;
                object6 = null;
            } else {
                string8 = stringArray3[i2];
            }
            if (f.b(string8, '[') && (n2 = al.b(string8, "[", 0)) != -1) {
                if (n2 == 0) {
                    int n5 = al.b(string8, "]", 0);
                    if (n5 == -1 || n2 >= n5) {
                        throw new RuntimeException("Unexpected use of square brankets:'" + string8 + "'");
                    }
                    if (n5 < string8.length() - 1 && n5 > 0) {
                        String string9 = string8.substring(n2, n5 + 1);
                        object6 = object2 = string8.substring(n5 + 1);
                        --i2;
                        string8 = string9;
                    }
                    if (n2 != 0 || n5 != string8.length() - 1 || string8.length() < 2) {
                        throw new RuntimeException("Error reading square brankets:'" + string8 + "'");
                    }
                    string8 = string8.substring(1, string8.length() - 1);
                    string8 = "get(" + string8 + ")";
                } else {
                    String string10 = string8.substring(0, n2);
                    String string11 = string8.substring(n2);
                    object6 = string11;
                    --i2;
                    string8 = string10;
                }
            }
            if (string8.equalsIgnoreCase("self")) {
                if (n7 != 0) {
                    throw new RuntimeException("No field:'" + string8 + "' globals");
                }
                if (stringArray3.length == 1) {
                    return UnitReference.selfUnitReference;
                }
                bl9 = true;
                continue;
            }
            if (i2 == 0 && string8.equalsIgnoreCase("game")) {
                n7 = 1;
                continue;
            }
            n2 = i2 == stringArray3.length - 1 ? 1 : 0;
            String string12 = null;
            if (bl9) {
                string12 = "self.";
            }
            if (n7 != 0) {
                string12 = "game.";
            }
            boolean bl6 = bl2;
            if (n2 == 0) {
                bl6 = false;
            }
            if (object5 != null) {
                object3 = ((LogicBoolean)object5).createContext();
            }
            if ((object2 = object3.parseNextElementInChain(string12, l2, string8, bl6, string2, string7, (LogicBoolean)object5)) == null) {
                throw new RuntimeException("Null function or field:'" + string8 + "'");
            }
            object5 = object2;
            string7 = string8;
            bl9 = true;
            m2.add(object2);
        }
        if (m2.size() == 0) {
            throw new RuntimeException("Unknown function:'" + string2 + "'");
        }
        LogicBoolean logicBoolean = null;
        for (int i3 = m2.a - 1; i3 >= 0; --i3) {
            LogicBoolean logicBoolean2 = (LogicBoolean)m2.get(i3);
            if (logicBoolean != null) {
                logicBoolean2 = logicBoolean2.setChild(logicBoolean);
            }
            logicBoolean = logicBoolean2;
        }
        LogicBoolean$ReturnType logicBoolean$ReturnType = logicBoolean.getReturnType();
        if (logicBoolean$ReturnType == LogicBoolean$ReturnType.voidReturn) {
            logicBoolean.throwVoidReturnError(string2);
            throw new RuntimeException("throwVoidReturnError");
        }
        if (bl2 && logicBoolean$ReturnType != LogicBoolean$ReturnType.bool) {
            throw new BooleanParseException("Function:'" + string2 + "' is expected to return a boolean type but it returns type: " + (Object)((Object)logicBoolean$ReturnType));
        }
        return logicBoolean;
    }

    public static String fixArguments(String string2) {
        String string3 = string2;
        if ((string3 = string3.trim()).equals("")) {
            return "";
        }
        if (!string3.startsWith("(") || !string3.endsWith(")")) {
            throw new RuntimeException("Failed to parse function arguments:'" + string3 + "'");
        }
        string3 = string3.substring(1, string3.length() - 1);
        string3 = string3.trim();
        return string3;
    }

    public static Matcher match(Pattern pattern, String string2) {
        Matcher matcher = pattern.matcher(string2);
        if (matcher.matches()) {
            return matcher;
        }
        return null;
    }

    public static void setArgumentsWithMapping(LogicBooleanLoader$ParameterMapping logicBooleanLoader$ParameterMapping, Object object, String string2, l l2, String string3) {
        if (string3 == null) {
            string3 = object.getClass().getSimpleName();
        }
        ArrayList<String> arrayList = new ArrayList<String>();
        if (string2 != null && !"".equals(string2)) {
            ArrayList arrayList2 = al.a(string2, ",", false);
            int n2 = 0;
            boolean bl2 = false;
            Iterator iterator = arrayList2.iterator();
            while (iterator.hasNext()) {
                String string4;
                String string5;
                String string6 = (String)iterator.next();
                int n3 = al.a(string6, "=");
                if (n3 > 0) {
                    string5 = string6.substring(0, n3);
                    string4 = string6.substring(n3 + 1);
                    bl2 = true;
                } else {
                    if (bl2) {
                        throw new BooleanParseException(string3 + "(): SyntaxError: Cannot use non-keyword arg after keyword arg");
                    }
                    if (logicBooleanLoader$ParameterMapping.numberOfPositionalParameters == 0) {
                        throw new BooleanParseException(string3 + "(): Function doesn't accept any non-keyword arguments.");
                    }
                    if (logicBooleanLoader$ParameterMapping.numberOfPositionalParameters <= n2) {
                        throw new BooleanParseException(string3 + "(): Too many non-keyword arguments. Only " + logicBooleanLoader$ParameterMapping.numberOfPositionalParameters + " accepted.");
                    }
                    string5 = null;
                    for (String string7 : logicBooleanLoader$ParameterMapping.parameters.keySet()) {
                        LogicBooleanLoader$ParameterMapping$FieldOrMethod logicBooleanLoader$ParameterMapping$FieldOrMethod = (LogicBooleanLoader$ParameterMapping$FieldOrMethod)logicBooleanLoader$ParameterMapping.parameters.get(string7);
                        if (logicBooleanLoader$ParameterMapping$FieldOrMethod.positionalOffset != n2) continue;
                        string5 = string7;
                        break;
                    }
                    if (string5 == null) {
                        throw new BooleanParseException("Error failed to find non-keyword argument index: " + n2);
                    }
                    string4 = string6;
                }
                String string8 = string5;
                string5 = string5.trim();
                string5 = string5.toLowerCase(Locale.ROOT);
                if (arrayList.contains(string5)) {
                    throw new BooleanParseException("SyntaxError: Argument '" + (String)string8 + "' has been listed more than once");
                }
                arrayList.add(string5);
                LogicBooleanLoader.setArgumentWithMapping(logicBooleanLoader$ParameterMapping, object, string5, string4, l2);
                ++n2;
            }
        }
        for (String string9 : logicBooleanLoader$ParameterMapping.parameters.keySet()) {
            LogicBooleanLoader$ParameterMapping$FieldOrMethod logicBooleanLoader$ParameterMapping$FieldOrMethod = (LogicBooleanLoader$ParameterMapping$FieldOrMethod)logicBooleanLoader$ParameterMapping.parameters.get(string9);
            if (!logicBooleanLoader$ParameterMapping$FieldOrMethod.required || arrayList.contains(string9)) continue;
            throw new BooleanParseException(string3 + "(): SyntaxError: Missing required argument: '" + string9 + "'");
        }
    }

    public static Object getArgumentTextWithMapping(LogicBooleanLoader$ParameterMapping$FieldOrMethod logicBooleanLoader$ParameterMapping$FieldOrMethod, Object object) {
        if (logicBooleanLoader$ParameterMapping$FieldOrMethod != null && logicBooleanLoader$ParameterMapping$FieldOrMethod.field != null) {
            Object object2;
            try {
                object2 = logicBooleanLoader$ParameterMapping$FieldOrMethod.field.get(object);
            }
            catch (IllegalArgumentException illegalArgumentException) {
                illegalArgumentException.printStackTrace();
                return "<error>";
            }
            catch (IllegalAccessException illegalAccessException) {
                illegalAccessException.printStackTrace();
                return "<error>";
            }
            if (object2 == null) {
                return null;
            }
            return object2;
        }
        if (logicBooleanLoader$ParameterMapping$FieldOrMethod != null && logicBooleanLoader$ParameterMapping$FieldOrMethod.method != null) {
            com.corrodinggames.rts.gameFramework.l.e("getArgumentTextWithMapping: method not supported");
            return "<method>";
        }
        com.corrodinggames.rts.gameFramework.l.e("getArgumentTextWithMapping: No method or field");
        return "<error>";
    }

    public static void setArgumentWithMapping(LogicBooleanLoader$ParameterMapping logicBooleanLoader$ParameterMapping, Object object, String string2, String string3, l l2) {
        LogicBooleanLoader$ParameterMapping$FieldOrMethod logicBooleanLoader$ParameterMapping$FieldOrMethod = (LogicBooleanLoader$ParameterMapping$FieldOrMethod)logicBooleanLoader$ParameterMapping.parameters.get(string2);
        if (logicBooleanLoader$ParameterMapping$FieldOrMethod != null && logicBooleanLoader$ParameterMapping$FieldOrMethod.field != null) {
            Class clazz = logicBooleanLoader$ParameterMapping$FieldOrMethod.type;
            Object object2 = LogicBooleanLoader.convertParameterData(string3, clazz, l2, logicBooleanLoader$ParameterMapping$FieldOrMethod.returnType, string2);
            if (object2 == null && logicBooleanLoader$ParameterMapping$FieldOrMethod.required) {
                throw new BooleanParseException("SyntaxError: Cannot set required argument: '" + string2 + "' to null");
            }
            try {
                logicBooleanLoader$ParameterMapping$FieldOrMethod.field.set(object, object2);
            }
            catch (IllegalArgumentException illegalArgumentException) {
                illegalArgumentException.printStackTrace();
                String string4 = illegalArgumentException.getMessage();
                if (string4 == null) {
                    throw new BooleanParseException("Error parameter:'" + string2 + "' on " + object.getClass().getSimpleName(), illegalArgumentException);
                }
                string4 = string4.replace("com.corrodinggames.rts.game.units.custom.logicBooleans.", "");
                string4 = string4.replace("java.lang.", "");
                throw new BooleanParseException("Error parameter:'" + string2 + "': " + string4);
            }
            catch (IllegalAccessException illegalAccessException) {
                throw new BooleanParseException("Error setting parameter:'" + string2 + "' on " + object.getClass().getSimpleName(), illegalAccessException);
            }
            return;
        }
        if (logicBooleanLoader$ParameterMapping$FieldOrMethod != null && logicBooleanLoader$ParameterMapping$FieldOrMethod.method != null) {
            Class clazz = logicBooleanLoader$ParameterMapping$FieldOrMethod.type;
            Object object3 = LogicBooleanLoader.convertParameterData(string3, clazz, l2, logicBooleanLoader$ParameterMapping$FieldOrMethod.returnType, string2);
            try {
                logicBooleanLoader$ParameterMapping$FieldOrMethod.method.invoke(object, object3);
            }
            catch (IllegalArgumentException illegalArgumentException) {
                illegalArgumentException.printStackTrace();
                String string5 = illegalArgumentException.getMessage();
                if (string5 == null) {
                    throw new BooleanParseException("Error parameter:'" + string2 + "' on " + object.getClass().getSimpleName(), illegalArgumentException);
                }
                string5 = string5.replace("com.corrodinggames.rts.game.units.custom.logicBooleans.", "");
                string5 = string5.replace("java.lang.", "");
                throw new BooleanParseException("Error setting parameter:'" + string2 + "': " + string5);
            }
            catch (IllegalAccessException illegalAccessException) {
                throw new BooleanParseException("Error setting parameter:'" + string2 + "' on " + object.getClass().getSimpleName(), illegalAccessException);
            }
            catch (InvocationTargetException invocationTargetException) {
                Throwable throwable = invocationTargetException.getCause();
                String string6 = "";
                if (throwable != null) {
                    string6 = " - " + throwable.getMessage();
                }
                throw new BooleanParseException("Error setting parameter:'" + string2 + "' on " + object.getClass().getSimpleName() + string6, invocationTargetException);
            }
            return;
        }
        throw new BooleanParseException("No parameter:'" + string2 + "' on " + object.getClass().getSimpleName() + " (Possible parameters:" + logicBooleanLoader$ParameterMapping.allParametersString + ")");
    }

    public static List getAllFieldsInherited(List list, Class clazz) {
        list.addAll(Arrays.asList(clazz.getFields()));
        return list;
    }

    public static Object convertParameterData(String string2, Class clazz, l l2, LogicBoolean$ReturnType logicBoolean$ReturnType, String string3) {
        if (string2 == null) {
            return null;
        }
        if ((string2 = string2.trim()).length() == 0) {
            return null;
        }
        if (string2.equals("null")) {
            return null;
        }
        if (clazz == LogicBoolean.class) {
            LogicBoolean$ReturnType logicBoolean$ReturnType2;
            LogicBoolean logicBoolean = LogicBooleanLoader.parseBooleanBlock(l2, string2, false);
            if (logicBoolean != null && logicBoolean$ReturnType != null && logicBoolean$ReturnType != (logicBoolean$ReturnType2 = logicBoolean.getReturnType())) {
                throw new BooleanParseException("Wrong type. Expected type: '" + (Object)((Object)logicBoolean$ReturnType) + "' for dynamic parameter '" + string3 + "' instead got type:'" + (Object)((Object)logicBoolean$ReturnType2) + "' (parsing: " + string2 + ")");
            }
            return logicBoolean;
        }
        if (f.s(string2)) {
            if (!f.c(string2, ".")) {
                if (clazz == String.class) {
                    return string2;
                }
                return Integer.parseInt(string2);
            }
            if (clazz == String.class) {
                return string2;
            }
            return Float.valueOf(Float.parseFloat(string2));
        }
        String string4 = string2.toLowerCase(Locale.ENGLISH);
        if ("false".equals(string4)) {
            return Boolean.FALSE;
        }
        if ("true".equals(string4)) {
            return Boolean.TRUE;
        }
        Matcher matcher = LogicBooleanLoader.match(patternSingleQuote, string2);
        if (matcher != null) {
            return f.q(matcher.group(1));
        }
        matcher = LogicBooleanLoader.match(patternDoubleQuote, string2);
        if (matcher != null) {
            return f.q(matcher.group(1));
        }
        matcher = LogicBooleanLoader.match(patternInteger, string2);
        if (matcher != null) {
            if (clazz == String.class) {
                return matcher.group(1);
            }
            return Integer.parseInt(matcher.group(1));
        }
        matcher = LogicBooleanLoader.match(patternFloat, string2);
        if (matcher != null) {
            if (clazz == String.class) {
                return matcher.group(1);
            }
            return Float.valueOf(Float.parseFloat(matcher.group(1)));
        }
        String string5 = "null";
        if (clazz != null) {
            string5 = "data of " + clazz.getSimpleName();
            if (clazz == String.class) {
                string5 = "string";
            }
            if (clazz == Float.TYPE) {
                string5 = "number";
            }
            if (clazz == Integer.TYPE) {
                string5 = "integer";
            }
            if (clazz == Boolean.TYPE) {
                string5 = "boolean";
            }
        }
        String string6 = "Failed to read parameter '" + string3 + "' expected non-dynamic " + string5 + " got: " + string2 + "";
        if (clazz == String.class) {
            string6 = string6 + " (A quoted string was expected)";
        }
        throw new BooleanParseException(string6);
    }

    public static String breakOuterLayerBrackets(String string2) {
        if (string2.startsWith("(") && string2.endsWith(")")) {
            int n2 = al.a(string2, 0);
            if (n2 == -1) {
                throw new RuntimeException("Brackets unbalanced. Starting '(' in '" + string2 + "' was not closed.");
            }
            if (n2 == string2.length() - 1) {
                string2 = string2.substring(1, string2.length() - 1);
                string2 = string2.trim();
                string2 = LogicBooleanLoader.breakOuterLayerBrackets(string2);
            }
        }
        return string2;
    }
}

