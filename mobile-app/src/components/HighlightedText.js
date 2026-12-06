import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { splitTextForHighlight } from '../../../shared/textSearch.js';

/**
 * Merender teks dengan menandai seluruh huruf/kata/kalimat yang cocok
 * menggunakan latar sorotan kuning (seperti pencarian di dokumen).
 */
export const HighlightedText = ({
  text,
  query,
  style,
  highlightStyle,
  numberOfLines,
}) => {
  const content = String(text ?? '');
  const trimmed = String(query ?? '').trim();

  if (!trimmed) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {content}
      </Text>
    );
  }

  const segments = splitTextForHighlight(content, trimmed);

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((seg, index) =>
        seg.isMatch ? (
          <Text key={index} style={[styles.highlight, highlightStyle]}>
            {seg.text}
          </Text>
        ) : (
          seg.text
        ),
      )}
    </Text>
  );
};

const styles = StyleSheet.create({
  highlight: {
    backgroundColor: '#FDE047',
    color: '#1D1B17',
    fontWeight: '800',
  },
});
