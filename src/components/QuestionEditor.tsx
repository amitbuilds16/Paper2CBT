import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CheckCircle2, CircleAlert } from 'lucide-react-native';
import { Question } from '../models';
import { Icon } from './Icon';
import { MathText } from './MathText';
import { PressableStyleState, ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = { question: Question; onChange: (next: Question) => void };

export const QuestionEditor = ({ question, onChange }: Props) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const lowConfidence = question.confidence < 75;
  const selectedType = question.type === 'integer' ? 'integer' : question.type === 'multiple' || question.type === 'multiple_choice' ? 'multiple' : 'single';
  const setType = (type: 'single' | 'multiple' | 'integer') => onChange({
    ...question,
    type: type === 'single' ? 'single_choice' : type === 'multiple' ? 'multiple_choice' : 'integer',
    correctOption: type === 'integer' ? null : question.correctOption,
    selectedOption: type === 'integer' ? null : question.selectedOption,
    correctAnswer: type === 'integer' ? question.correctAnswer || null : null,
    selectedAnswer: type === 'integer' ? question.selectedAnswer || null : null,
    marks: question.marks ?? 4,
    negative: type === 'integer' ? 0 : question.negative ?? 1,
  });
  return (
    <View style={[styles.card, lowConfidence && styles.lowConfidenceCard]}>
      <View style={styles.cardHeader}>
        <View style={styles.numberBadge}><Text style={styles.numberText}>Q{question.number}</Text></View>
        <View style={styles.headerCopy}><Text style={styles.subject}>{question.subject}</Text><Text style={styles.questionType}>{selectedType} question</Text></View>
        <View style={[styles.confidence, lowConfidence ? styles.lowConfidence : styles.highConfidence]}><Icon icon={lowConfidence ? CircleAlert : CheckCircle2} color={lowConfidence ? colors.amber : colors.green} size={14} /><Text style={[styles.confidenceText, lowConfidence && styles.lowConfidenceText, !lowConfidence && styles.highConfidenceText]}>{question.confidence}%</Text></View>
      </View>
      {lowConfidence ? <Text style={styles.reviewHint}>Check this parse against the source before starting.</Text> : null}
      {question.images?.some((image) => image.uri) ? <View style={styles.images}><Text style={styles.label}>Source crop</Text><View style={styles.imageRow}>{question.images.filter((image) => image.uri).map((image, index) => <Image key={`${question.id}-image-${index}`} accessibilityLabel={`Source image ${index + 1} for question ${question.number}`} source={{ uri: image.uri || undefined }} style={styles.sourceImage} />)}</View></View> : null}
      <Text style={styles.label}>Question text</Text>
      <TextInput accessibilityLabel={`Question ${question.number} text`} multiline onChangeText={(prompt) => onChange({ ...question, prompt })} style={styles.promptInput} value={question.prompt} />
      {question.prompt ? (
        <View style={styles.previewBox}>
          <Text style={styles.previewLabel}>RENDERED PREVIEW</Text>
          <MathText text={question.prompt} style={styles.previewText} />
        </View>
      ) : null}
      <Text style={styles.label}>Type</Text>
      <View style={styles.typeRow}>{(['single', 'multiple', 'integer'] as const).map((type) => <Pressable key={type} accessibilityRole="radio" accessibilityLabel={`${type} question type`} accessibilityState={{ selected: selectedType === type }} onPress={() => setType(type)} style={({ hovered }: PressableStyleState) => [styles.typeButton, selectedType === type && styles.selectedTypeButton, hovered && selectedType !== type && styles.typeButtonHover]}><Text style={[styles.typeButtonText, selectedType === type && styles.selectedTypeButtonText]}>{type}</Text></Pressable>)}</View>
      {selectedType === 'integer' ? <View style={styles.integerAnswer}><Text style={styles.label}>Correct numeric answer</Text><Text style={styles.correctAnswer}>{question.correctAnswer || 'Not supplied'}</Text></View> : <><Text style={styles.label}>Options</Text>{question.options.map((option, index) => <View key={`${question.id}-${index}`} style={styles.optionRow}><Text style={styles.optionLetter}>{String.fromCharCode(65 + index)}</Text><TextInput accessibilityLabel={`Question ${question.number} option ${String.fromCharCode(65 + index)}`} onChangeText={(value) => { const options = [...question.options]; options[index] = value; onChange({ ...question, options }); }} style={styles.optionInput} value={option} />{question.correctOption === index ? <Icon icon={CheckCircle2} color={colors.green} size={17} /> : null}</View>)}</>}
      <View style={styles.scoringRow}><View style={styles.scoringField}><Text style={styles.label}>Marks</Text><TextInput accessibilityLabel={`Question ${question.number} marks`} keyboardType="numeric" onChangeText={(value) => onChange({ ...question, marks: Number(value) || 0 })} style={styles.scoringInput} value={String(question.marks ?? 4)} /></View><View style={styles.scoringField}><Text style={styles.label}>Wrong penalty</Text><TextInput accessibilityLabel={`Question ${question.number} wrong penalty`} keyboardType="numeric" onChangeText={(value) => onChange({ ...question, negative: Number(value) || 0 })} style={styles.scoringInput} value={String(question.negative ?? (selectedType === 'integer' ? 0 : 1))} /></View></View>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: question.confidence === 100 }} onPress={() => onChange({ ...question, confidence: 100 })} style={({ hovered, pressed }: PressableStyleState) => [styles.confirmButton, (hovered || pressed) && styles.confirmHover]}><Text style={styles.confirmText}>{question.confidence === 100 ? 'Confirmed' : 'Confirm question'}</Text></Pressable>
    </View>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: { backgroundColor: colors.card, borderColor: colors.border, borderRadius: tokens.radius.lg, borderWidth: 1, marginBottom: 12, padding: 18 },
  lowConfidenceCard: { backgroundColor: colors.amberSoft, borderColor: 'rgba(220,160,56,0.4)' },
  cardHeader: { alignItems: 'center', flexDirection: 'row', marginBottom: 13 },
  numberBadge: { alignItems: 'center', backgroundColor: colors.primarySoft, borderColor: colors.borderStrong, borderRadius: tokens.radius.sm, borderWidth: 1, height: 34, justifyContent: 'center', width: 42 },
  numberText: { color: colors.primaryText, fontFamily: tokens.font.monoMedium, fontSize: 12, fontVariant: ['tabular-nums'] },
  headerCopy: { flex: 1, marginLeft: 10 },
  subject: { color: colors.ink, fontFamily: tokens.font.bodyBold, fontSize: 13 },
  questionType: { color: colors.muted, fontFamily: tokens.font.body, fontSize: 11, marginTop: 3, textTransform: 'capitalize' },
  confidence: { alignItems: 'center', borderRadius: tokens.radius.pill, flexDirection: 'row', gap: 5, paddingHorizontal: 9, paddingVertical: 6 },
  highConfidence: { backgroundColor: colors.greenSoft },
  lowConfidence: { backgroundColor: colors.amberSoft },
  confidenceText: { fontFamily: tokens.font.monoMedium, fontSize: 11, fontVariant: ['tabular-nums'] },
  highConfidenceText: { color: colors.green },
  lowConfidenceText: { color: colors.amber },
  reviewHint: { color: colors.amber, fontFamily: tokens.font.body, fontSize: 12, lineHeight: 17, marginBottom: 10 },
  label: { color: colors.subtle, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2, marginBottom: 6, textTransform: 'uppercase' },
  promptInput: { backgroundColor: colors.inputBg, borderColor: colors.border, borderRadius: tokens.radius.sm, borderWidth: 1, color: colors.ink, fontFamily: tokens.font.body, fontSize: 14, lineHeight: 20, minHeight: 72, padding: 11, textAlignVertical: 'top' },
  previewBox: { backgroundColor: colors.primarySoft, borderColor: colors.border, borderRadius: tokens.radius.sm, borderWidth: 1, marginTop: 8, marginBottom: 12, padding: 10 },
  previewLabel: { color: colors.primaryText, fontFamily: tokens.font.mono, fontSize: 10, letterSpacing: 1.2, marginBottom: 4 },
  previewText: { color: colors.ink, fontFamily: tokens.font.body, fontSize: 13, lineHeight: 20 },
  optionRow: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 8 },
  optionLetter: { color: colors.primaryText, fontFamily: tokens.font.monoMedium, fontSize: 12, width: 20 },
  optionInput: { backgroundColor: colors.inputBg, borderColor: colors.border, borderRadius: tokens.radius.sm, borderWidth: 1, color: colors.ink, flex: 1, fontFamily: tokens.font.body, fontSize: 13, paddingHorizontal: 10, paddingVertical: 9 },
  confirmButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingVertical: 6 },
  confirmHover: { opacity: 0.8 },
  confirmText: { color: colors.primaryText, fontFamily: tokens.font.bodySemiBold, fontSize: 12 },
  images: { marginBottom: 12 },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sourceImage: { backgroundColor: colors.elevated, borderRadius: tokens.radius.sm, height: 100, width: 130 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  typeButton: { borderColor: colors.border, borderRadius: tokens.radius.sm, borderWidth: 1, justifyContent: 'center', minHeight: 44, paddingHorizontal: 14, paddingVertical: 9 },
  typeButtonHover: { borderColor: colors.borderStrong },
  selectedTypeButton: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  typeButtonText: { color: colors.muted, fontFamily: tokens.font.bodyMedium, fontSize: 12, textTransform: 'capitalize' },
  selectedTypeButtonText: { color: colors.primaryText },
  integerAnswer: { backgroundColor: colors.greenSoft, borderColor: 'rgba(46,184,117,0.3)', borderRadius: tokens.radius.sm, borderWidth: 1, marginBottom: 12, padding: 10 },
  correctAnswer: { color: colors.green, fontFamily: tokens.font.bodyBold, fontSize: 14 },
  scoringRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  scoringField: { flex: 1 },
  scoringInput: { backgroundColor: colors.inputBg, borderColor: colors.border, borderRadius: tokens.radius.sm, borderWidth: 1, color: colors.ink, fontFamily: tokens.font.body, fontSize: 13, paddingHorizontal: 10, paddingVertical: 9 },
});
