import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  Chip,
  Container,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  CircularProgress,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
  Avatar,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CommentIcon from '@mui/icons-material/Comment';
import ArticleIcon from '@mui/icons-material/Article';
import axios from 'axios';
import { format } from 'date-fns';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

/**
 * CommentsList Component
 * Displays and manages comments with filtering and moderation actions
 */
function CommentsList() {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' or 'table'

  // Fetch comments from API
  const fetchComments = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/comments`, {
        params: {
          status: filter,
          page: page + 1,
          limit: rowsPerPage,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      setComments(response.data.data.comments);
      setTotal(response.data.data.pagination.total);
    } catch (err) {
      console.error('Error fetching comments:', err);
      setError('Failed to load comments. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Moderate a comment
  const moderateComment = async (commentId, action) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_URL}/comments/${commentId}/moderate`,
        { action },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      
      // Refresh comments list
      fetchComments();
    } catch (err) {
      console.error('Error moderating comment:', err);
      setError(`Failed to ${action} comment. Please try again.`);
    }
  };

  useEffect(() => {
    fetchComments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, page, rowsPerPage]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'warning',
      approved: 'success',
      hidden: 'info',
      deleted: 'error',
    };
    return colors[status] || 'default';
  };

  // Group comments by postId
  const groupCommentsByPost = (comments) => {
    const grouped = {};
    comments.forEach(comment => {
      const postId = comment.postId || 'unknown';
      if (!grouped[postId]) {
        grouped[postId] = [];
      }
      grouped[postId].push(comment);
    });
    return grouped;
  };

  const groupedComments = groupCommentsByPost(comments);

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" component="h1" fontWeight="bold" mb={3}>
        Comments Management
      </Typography>

      {/* Filter Buttons and View Toggle */}
      <Box mb={3} display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
        <ButtonGroup variant="outlined">
          <Button
            variant={filter === 'pending' ? 'contained' : 'outlined'}
            onClick={() => {
              setFilter('pending');
              setPage(0);
            }}
          >
            Pending
          </Button>
          <Button
            variant={filter === 'approved' ? 'contained' : 'outlined'}
            onClick={() => {
              setFilter('approved');
              setPage(0);
            }}
          >
            Approved
          </Button>
          <Button
            variant={filter === 'hidden' ? 'contained' : 'outlined'}
            onClick={() => {
              setFilter('hidden');
              setPage(0);
            }}
          >
            Hidden
          </Button>
          <Button
            variant={filter === 'deleted' ? 'contained' : 'outlined'}
            onClick={() => {
              setFilter('deleted');
              setPage(0);
            }}
          >
            Deleted
          </Button>
        </ButtonGroup>
        
        <ButtonGroup variant="outlined" size="small">
          <Button
            variant={viewMode === 'grouped' ? 'contained' : 'outlined'}
            onClick={() => setViewMode('grouped')}
            startIcon={<ArticleIcon />}
          >
            Grouped by Post
          </Button>
          <Button
            variant={viewMode === 'table' ? 'contained' : 'outlined'}
            onClick={() => setViewMode('table')}
            startIcon={<CommentIcon />}
          >
            Table View
          </Button>
        </ButtonGroup>
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Comments Display */}
      <Card>
        <CardContent>
          {loading ? (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress />
            </Box>
          ) : comments.length === 0 ? (
            <Box textAlign="center" p={4}>
              <Typography color="text.secondary">
                No comments found with status: {filter}
              </Typography>
            </Box>
          ) : viewMode === 'grouped' ? (
            // Grouped View: Posts with Comments
            <Box>
              {Object.entries(groupedComments).map(([postId, postComments]) => {
                // Get the most recent comment date for this post
                const latestComment = postComments.sort((a, b) => 
                  new Date(b.createdTime) - new Date(a.createdTime)
                )[0];
                
                return (
                  <Accordion key={postId} defaultExpanded sx={{ mb: 2 }}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Box display="flex" alignItems="center" gap={2} width="100%">
                        <ArticleIcon color="primary" />
                        <Box flex={1}>
                          <Typography variant="subtitle1" fontWeight="bold">
                            Post ID: {postId}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {postComments.length} {postComments.length === 1 ? 'comment' : 'comments'} • 
                            Latest: {format(new Date(latestComment.createdTime), 'MMM dd, yyyy')}
                          </Typography>
                        </Box>
                        <Chip
                          label={postComments[0]?.status || 'pending'}
                          size="small"
                          color={getStatusColor(postComments[0]?.status || 'pending')}
                        />
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Box>
                        {postComments.map((comment, idx) => (
                          <Box key={comment._id}>
                            <Card variant="outlined" sx={{ mb: 1.5, bgcolor: 'background.default' }}>
                              <CardContent>
                                <Box display="flex" gap={2}>
                                  <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}>
                                    {comment.from.name.charAt(0).toUpperCase()}
                                  </Avatar>
                                  <Box flex={1}>
                                    <Box display="flex" justifyContent="space-between" alignItems="start" mb={1}>
                                      <Box>
                                        <Typography variant="subtitle2" fontWeight="bold">
                                          {comment.from.name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                          {format(new Date(comment.createdTime), 'MMM dd, yyyy HH:mm')}
                                        </Typography>
                                      </Box>
                                      <Box display="flex" gap={1} flexWrap="wrap">
                                        <Chip
                                          label={`Tox: ${Math.round(comment.toxicityScore * 100)}%`}
                                          size="small"
                                          color={comment.toxicityScore > 0.7 ? 'error' : 'default'}
                                        />
                                        <Chip
                                          label={`Sent: ${comment.sentimentScore.toFixed(2)}`}
                                          size="small"
                                          color={comment.sentimentScore < -0.5 ? 'warning' : 'default'}
                                        />
                                        <Chip
                                          label={comment.status}
                                          size="small"
                                          color={getStatusColor(comment.status)}
                                        />
                                      </Box>
                                    </Box>
                                    <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap' }}>
                                      {comment.message || '(No message)'}
                                    </Typography>
                                    <Box display="flex" gap={1} justifyContent="flex-end">
                                      <IconButton
                                        size="small"
                                        color="success"
                                        onClick={() => moderateComment(comment._id, 'approve')}
                                        title="Approve"
                                      >
                                        <CheckIcon fontSize="small" />
                                      </IconButton>
                                      <IconButton
                                        size="small"
                                        color="info"
                                        onClick={() => moderateComment(comment._id, 'hide')}
                                        title="Hide"
                                      >
                                        <VisibilityOffIcon fontSize="small" />
                                      </IconButton>
                                      <IconButton
                                        size="small"
                                        color="error"
                                        onClick={() => moderateComment(comment._id, 'delete')}
                                        title="Delete"
                                      >
                                        <DeleteIcon fontSize="small" />
                                      </IconButton>
                                    </Box>
                                  </Box>
                                </Box>
                              </CardContent>
                            </Card>
                            {idx < postComments.length - 1 && <Divider sx={{ my: 1 }} />}
                          </Box>
                        ))}
                      </Box>
                    </AccordionDetails>
                  </Accordion>
                );
              })}
              
              {/* Pagination */}
              <TablePagination
                component="div"
                count={total}
                page={page}
                onPageChange={handleChangePage}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                rowsPerPageOptions={[10, 20, 50, 100]}
              />
            </Box>
          ) : (
            // Table View
            <>
              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Author</strong></TableCell>
                      <TableCell><strong>Message</strong></TableCell>
                      <TableCell align="center"><strong>Toxicity</strong></TableCell>
                      <TableCell align="center"><strong>Sentiment</strong></TableCell>
                      <TableCell align="center"><strong>Status</strong></TableCell>
                      <TableCell align="center"><strong>Date</strong></TableCell>
                      <TableCell align="center"><strong>Actions</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {comments.map((comment) => (
                      <TableRow key={comment._id} hover>
                        <TableCell>{comment.from.name}</TableCell>
                        <TableCell sx={{ maxWidth: 300 }}>
                          {comment.message.substring(0, 100)}
                          {comment.message.length > 100 && '...'}
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={`${Math.round(comment.toxicityScore * 100)}%`}
                            size="small"
                            color={comment.toxicityScore > 0.7 ? 'error' : 'default'}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={comment.sentimentScore.toFixed(2)}
                            size="small"
                            color={comment.sentimentScore < -0.5 ? 'warning' : 'default'}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={comment.status}
                            size="small"
                            color={getStatusColor(comment.status)}
                          />
                        </TableCell>
                        <TableCell align="center">
                          {format(new Date(comment.createdTime), 'MMM dd, yyyy')}
                        </TableCell>
                        <TableCell align="center">
                          <Box display="flex" gap={0.5} justifyContent="center">
                            <IconButton
                              size="small"
                              color="success"
                              onClick={() => moderateComment(comment._id, 'approve')}
                              title="Approve"
                            >
                              <CheckIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="info"
                              onClick={() => moderateComment(comment._id, 'hide')}
                              title="Hide"
                            >
                              <VisibilityOffIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => moderateComment(comment._id, 'delete')}
                              title="Delete"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              
              {/* Pagination */}
              <TablePagination
                component="div"
                count={total}
                page={page}
                onPageChange={handleChangePage}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                rowsPerPageOptions={[10, 20, 50, 100]}
              />
            </>
          )}
        </CardContent>
      </Card>
    </Container>
  );
}

export default CommentsList;
