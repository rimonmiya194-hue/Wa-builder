package com.wabuilder.studio.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Exact visual palette matched to the original HopWeb Material design tokens:
 * colorPrimary (#007BFF), venter (#0D97FF), ash (#E3E3E3), deep_ash (#CDCDCD),
 * sub_theme_color (#616161), homeForeground (#979797), server green, publish orange.
 */
object HopWebColors {
  val Primary = Color(0xFF007BFF)
  val PrimaryBright = Color(0xFF0D97FF)
  val PrimaryDark = Color(0xFF339CFF)

  // Action button accents directly seen in HopWeb Workspace
  val ServerGreen = Color(0xFF2FA13C)
  val PublishOrange = Color(0xFFD98719)
  val TipOrangeBgLight = Color(0xFFFFF4E5)
  val TipOrangeBgDark = Color(0xFF332614)
  val TipOrangeText = Color(0xFFD47C0B)
  val TipBlueBgLight = Color(0xFFEAF3FF)
  val TipBlueBgDark = Color(0xFF15253A)
  val TipBlueText = Color(0xFF1565C0)
  val ErrorBanner = Color(0xFFE6914E)
  val DangerRed = Color(0xFFD93025)
  val EditorPlayGreen = Color(0xFF27AE60)

  // Light tokens (HopWeb default)
  val LightBackground = Color(0xFFFFFFFF)
  val LightSurface = Color(0xFFFFFFFF)
  val LightCard = Color(0xFFEFEFEF)       // soft rounded cards matching HopWeb screenshots
  val LightCardPressed = Color(0xFFE3E3E3) // @color/ash
  val LightDivider = Color(0xFFCDCDCD)     // @color/deep_ash
  val LightStroke = Color(0xFF9E9E9E)      // @color/ripple_ash-inspired pill stroke
  val LightOnSurface = Color(0xFF000000)   // @color/activityForeground
  val LightSubText = Color(0xFF616161)     // @color/sub_theme_color
  val LightMuted = Color(0xFF979797)       // @color/homeForeground

  // Dark tokens
  val DarkBackground = Color(0xFF121212)
  val DarkSurface = Color(0xFF1A1A1A)
  val DarkCard = Color(0xFF242528)
  val DarkDivider = Color(0xFF34363A)
  val DarkStroke = Color(0xFF5A5D63)
  val DarkOnSurface = Color(0xFFFFFFFF)
  val DarkSubText = Color(0xFFB5B8BE)
  val DarkMuted = Color(0xFF8A8E96)
}

private val HopWebLightScheme = lightColorScheme(
  primary = HopWebColors.Primary,
  onPrimary = Color.White,
  primaryContainer = Color(0xFFDCEEFF),
  onPrimaryContainer = Color(0xFF003B80),
  secondary = HopWebColors.PrimaryBright,
  onSecondary = Color.White,
  secondaryContainer = HopWebColors.LightCard,
  onSecondaryContainer = HopWebColors.LightOnSurface,
  background = HopWebColors.LightBackground,
  onBackground = HopWebColors.LightOnSurface,
  surface = HopWebColors.LightSurface,
  onSurface = HopWebColors.LightOnSurface,
  surfaceVariant = HopWebColors.LightCard,
  onSurfaceVariant = HopWebColors.LightSubText,
  outline = HopWebColors.LightStroke,
  outlineVariant = HopWebColors.LightDivider,
  error = HopWebColors.DangerRed,
  onError = Color.White
)

private val HopWebDarkScheme = darkColorScheme(
  primary = HopWebColors.PrimaryDark,
  onPrimary = Color.White,
  primaryContainer = Color(0xFF163556),
  onPrimaryContainer = Color(0xFFD6E9FF),
  secondary = HopWebColors.PrimaryBright,
  onSecondary = Color.White,
  secondaryContainer = HopWebColors.DarkCard,
  onSecondaryContainer = HopWebColors.DarkOnSurface,
  background = HopWebColors.DarkBackground,
  onBackground = HopWebColors.DarkOnSurface,
  surface = HopWebColors.DarkSurface,
  onSurface = HopWebColors.DarkOnSurface,
  surfaceVariant = HopWebColors.DarkCard,
  onSurfaceVariant = HopWebColors.DarkSubText,
  outline = HopWebColors.DarkStroke,
  outlineVariant = HopWebColors.DarkDivider,
  error = Color(0xFFFF6B6B),
  onError = Color.Black
)

private val HopWebTypography = Typography(
  displaySmall = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Bold,
    fontSize = 30.sp,
    lineHeight = 36.sp,
    letterSpacing = (-0.3).sp
  ),
  headlineMedium = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Bold,
    fontSize = 24.sp,
    lineHeight = 30.sp
  ),
  headlineSmall = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Bold,
    fontSize = 20.sp,
    lineHeight = 26.sp
  ),
  titleMedium = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.SemiBold,
    fontSize = 16.sp,
    lineHeight = 22.sp
  ),
  titleSmall = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Medium,
    fontSize = 14.sp,
    lineHeight = 20.sp
  ),
  bodyLarge = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Normal,
    fontSize = 15.sp,
    lineHeight = 22.sp
  ),
  bodyMedium = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Normal,
    fontSize = 14.sp,
    lineHeight = 20.sp
  ),
  bodySmall = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Normal,
    fontSize = 12.sp,
    lineHeight = 16.sp
  ),
  labelLarge = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.SemiBold,
    fontSize = 14.sp,
    lineHeight = 20.sp
  ),
  labelMedium = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontWeight = FontWeight.Medium,
    fontSize = 12.sp,
    lineHeight = 16.sp
  )
)

private val HopWebShapes = Shapes(
  small = RoundedCornerShape(10.dp),
  medium = RoundedCornerShape(16.dp),
  large = RoundedCornerShape(20.dp),
  extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun HopWebTheme(
  darkTheme: Boolean,
  content: @Composable () -> Unit
) {
  MaterialTheme(
    colorScheme = if (darkTheme) HopWebDarkScheme else HopWebLightScheme,
    typography = HopWebTypography,
    shapes = HopWebShapes,
    content = content
  )
}
