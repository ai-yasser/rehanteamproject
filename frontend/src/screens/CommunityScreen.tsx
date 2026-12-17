import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../services/api';
import { SkeletonCard } from '../components/SkeletonCard';
import { COLORS } from '../theme';
import type { CommunityCategory, CommunityPost, SafetyTip } from '../types';

const TipCard = memo(({ tip }: { tip: SafetyTip }) => (
  <View style={styles.card}>
    <Text style={styles.postCat}>{tip.category.toUpperCase()}</Text>
    <Text style={styles.postTitle}>{tip.title}</Text>
    <Text style={styles.postBody}>{tip.description}</Text>
  </View>
));

const PostCard = memo(
  ({
    post,
    draftComment,
    onChangeComment,
    onToggleLike,
    onSendComment,
  }: {
    post: CommunityPost;
    draftComment: string;
    onChangeComment: (postId: string, text: string) => void;
    onToggleLike: (postId: string) => void;
    onSendComment: (postId: string) => void;
  }) => (
    <View style={styles.card}>
      <Text style={styles.postCat}>{post.categoryId?.name || 'Community'}</Text>
      <Text style={styles.postTitle}>{post.title}</Text>
      <Text style={styles.postAuthor}>By {post.userId?.fullName || 'Member'}</Text>
      <Text style={styles.postBody}>{post.content}</Text>

      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.likeBtn} onPress={() => onToggleLike(post._id)}>
          <Ionicons
            name={post.likedByMe ? 'heart' : 'heart-outline'}
            size={18}
            color={post.likedByMe ? COLORS.crimson : COLORS.textSecondary}
          />
          <Text style={styles.actionText}>{post.likesCount}</Text>
        </TouchableOpacity>
        <Text style={styles.actionText}>{post.commentsCount} comment(s)</Text>
      </View>

      <View style={styles.commentRow}>
        <TextInput
          style={styles.commentInput}
          placeholder="Add a supportive comment..."
          placeholderTextColor={COLORS.textSecondary}
          value={draftComment}
          onChangeText={(txt) => onChangeComment(post._id, txt)}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={() => onSendComment(post._id)}>
          <Ionicons name="send" size={16} color={COLORS.navy} />
        </TouchableOpacity>
      </View>
    </View>
  )
);

export function CommunityScreen() {
  const [section, setSection] = useState<'forum' | 'tips'>('forum');
  const [categories, setCategories] = useState<CommunityCategory[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [tips, setTips] = useState<SafetyTip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [commentText, setCommentText] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    try {
      const [cRes, pRes, tRes] = await Promise.all([
        apiFetch<{ categories: CommunityCategory[] }>('/api/community/categories'),
        apiFetch<{ posts: CommunityPost[] }>('/api/community/posts'),
        apiFetch<{ tips: SafetyTip[] }>('/api/community/safety-tips'),
      ]);
      setCategories(cRes.categories);
      if (cRes.categories[0] && !selectedCat) {
        setSelectedCat(cRes.categories[0]._id);
      }
      setPosts(pRes.posts);
      setTips(tRes.tips);
    } catch {
      // Keep current state
    } finally {
      setLoading(false);
    }
  }, [selectedCat]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  async function createPost() {
    if (!selectedCat || !newTitle.trim() || !newContent.trim()) {
      Alert.alert('Incomplete Post', 'Enter a title and message.');
      return;
    }
    try {
      await apiFetch('/api/community/posts', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: selectedCat,
          title: newTitle.trim(),
          content: newContent.trim(),
        }),
      });
      setNewTitle('');
      setNewContent('');
      loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to publish post');
    }
  }

  const toggleLike = useCallback(
    async (postId: string) => {
      try {
        await apiFetch(`/api/community/posts/${postId}/like`, { method: 'POST' });
        loadData();
      } catch {
        // Ignore
      }
    },
    [loadData]
  );

  const addComment = useCallback(
    async (postId: string) => {
      const text = (commentText[postId] || '').trim();
      if (!text) return;
      try {
        await apiFetch(`/api/community/posts/${postId}/comments`, {
          method: 'POST',
          body: JSON.stringify({ comment: text }),
        });
        setCommentText((c) => ({ ...c, [postId]: '' }));
        loadData();
      } catch {
        // Ignore
      }
    },
    [commentText, loadData]
  );

  const handleChangeComment = useCallback((postId: string, text: string) => {
    setCommentText((c) => ({ ...c, [postId]: text }));
  }, []);

  const renderPost = useCallback(
    ({ item }: { item: CommunityPost }) => (
      <PostCard
        post={item}
        draftComment={commentText[item._id] || ''}
        onChangeComment={handleChangeComment}
        onToggleLike={toggleLike}
        onSendComment={addComment}
      />
    ),
    [commentText, handleChangeComment, toggleLike, addComment]
  );

  const renderTip = useCallback(({ item }: { item: SafetyTip }) => <TipCard tip={item} />, []);
  const keyExtractor = useCallback((item: { _id: string }) => item._id, []);

  const forumHeader = (
    <View style={[styles.card, { marginBottom: 12 }]}>
      <Text style={styles.cardTitle}>Share a Route Alert or Safety Update</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        {categories.map((c) => (
          <TouchableOpacity
            key={c._id}
            style={[styles.catChip, selectedCat === c._id && styles.catChipActive]}
            onPress={() => setSelectedCat(c._id)}
          >
            <Text style={styles.catChipText}>{c.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <TextInput
        style={styles.input}
        placeholder="Post title"
        placeholderTextColor={COLORS.textSecondary}
        value={newTitle}
        onChangeText={setNewTitle}
      />
      <TextInput
        style={styles.input}
        placeholder="Write advice or warning..."
        placeholderTextColor={COLORS.textSecondary}
        value={newContent}
        onChangeText={setNewContent}
      />
      <TouchableOpacity style={styles.postBtn} onPress={createPost}>
        <Text style={styles.postBtnText}>Publish to Community</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.root}>
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, section === 'forum' && styles.tabBtnActive]}
          onPress={() => setSection('forum')}
        >
          <Text style={[styles.tabText, section === 'forum' && styles.tabTextActive]}>
            Community Forum
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, section === 'tips' && styles.tabBtnActive]}
          onPress={() => setSection('tips')}
        >
          <Text style={[styles.tabText, section === 'tips' && styles.tabTextActive]}>
            Safety Tips ({tips.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.content}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : section === 'forum' ? (
        <FlatList
          data={posts}
          renderItem={renderPost}
          keyExtractor={keyExtractor}
          ListHeaderComponent={forumHeader}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.amber} />}
        />
      ) : (
        <FlatList
          data={tips}
          renderItem={renderTip}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.amber} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.slateDark },
  tabRow: { flexDirection: 'row', backgroundColor: COLORS.navy, padding: 6, gap: 6 },
  tabBtn: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  tabBtnActive: { backgroundColor: COLORS.navyLight },
  tabText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: COLORS.amber },
  content: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  cardTitle: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 14 },
  catChip: {
    backgroundColor: COLORS.slateDark,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    minHeight: 38,
    justifyContent: 'center',
    marginRight: 8,
  },
  catChipActive: { borderColor: COLORS.amber, backgroundColor: '#78350F' },
  catChipText: { color: COLORS.textPrimary, fontSize: 11 },
  input: {
    backgroundColor: COLORS.slateDark,
    color: COLORS.textPrimary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
    fontSize: 13,
  },
  postBtn: {
    backgroundColor: COLORS.amber,
    borderRadius: 10,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postBtnText: { color: COLORS.navy, fontWeight: '800', fontSize: 13 },
  postCat: { color: COLORS.amber, fontSize: 11, fontWeight: '700' },
  postTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', marginTop: 2 },
  postAuthor: { color: COLORS.sky, fontSize: 11, marginBottom: 6 },
  postBody: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 10 },
  likeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingRight: 8 },
  actionText: { color: COLORS.textSecondary, fontSize: 12 },
  commentRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  commentInput: {
    flex: 1,
    backgroundColor: COLORS.slateDark,
    color: COLORS.textPrimary,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    fontSize: 12,
  },
  sendBtn: {
    backgroundColor: COLORS.amber,
    borderRadius: 10,
    width: 48,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
