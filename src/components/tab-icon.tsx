import { StyleSheet, View, type ColorValue } from "react-native";

type TabIconName = "today" | "journal" | "calendar" | "settings";

type TabIconProps = {
  name: TabIconName;
  color: ColorValue;
  focused: boolean;
};

/**
 * Small geometric tab glyphs, drawn with views so they render the same
 * on iOS and Android without an icon-font dependency.
 */
export function TabIcon({ name, color, focused }: TabIconProps) {
  return (
    <View style={styles.frame}>
      {name === "today" ? (
        <View style={[styles.circle, { borderColor: color }]}>
          {focused ? (
            <View style={[styles.circleDot, { backgroundColor: color }]} />
          ) : null}
        </View>
      ) : null}

      {name === "journal" ? (
        <View style={styles.lines}>
          <View
            style={[
              styles.line,
              { backgroundColor: color, width: focused ? 18 : 16 },
            ]}
          />
          <View
            style={[
              styles.line,
              { backgroundColor: color, width: focused ? 13 : 16 },
            ]}
          />
          <View
            style={[
              styles.line,
              { backgroundColor: color, width: focused ? 18 : 16 },
            ]}
          />
        </View>
      ) : null}

      {name === "calendar" ? (
        <View style={[styles.calendar, { borderColor: color }]}>
          <View style={[styles.calendarRule, { backgroundColor: color }]} />
          <View style={[styles.calendarDot, { backgroundColor: color }]} />
        </View>
      ) : null}

      {name === "settings" ? (
        <View style={styles.sliders}>
          <View style={[styles.sliderRow, { borderColor: color }]}>
            <View
              style={[
                styles.sliderKnob,
                { backgroundColor: color, left: focused ? 0 : 9 },
              ]}
            />
          </View>
          <View style={[styles.sliderRow, { borderColor: color }]}>
            <View
              style={[
                styles.sliderKnob,
                { backgroundColor: color, left: focused ? 10 : 2 },
              ]}
            />
          </View>
          <View style={[styles.sliderRow, { borderColor: color }]}>
            <View
              style={[
                styles.sliderKnob,
                { backgroundColor: color, left: focused ? 4 : 11 },
              ]}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  circle: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
  },
  circleDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  lines: {
    gap: 3.5,
  },
  line: {
    height: 2,
    borderRadius: 1,
  },
  calendar: {
    width: 18,
    height: 17,
    borderWidth: 1.8,
    borderRadius: 4,
    paddingTop: 4,
    alignItems: "center",
  },
  calendarRule: {
    width: 18,
    height: 1.8,
  },
  calendarDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 3,
  },
  sliders: {
    width: 18,
    gap: 3,
  },
  sliderRow: {
    width: 18,
    height: 4,
    borderWidth: 1.5,
    borderRadius: 2,
    justifyContent: "center",
  },
  sliderKnob: {
    position: "absolute",
    width: 5,
    height: 5,
    borderRadius: 3,
    top: -2,
  },
});
