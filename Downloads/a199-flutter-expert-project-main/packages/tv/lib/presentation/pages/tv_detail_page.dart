import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/common/constants.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:ditonton/presentation/pages/season_detail_page.dart';
import 'package:ditonton/presentation/provider/tv_detail_notifier.dart';
import 'package:ditonton/presentation/widgets/season_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_rating_bar/flutter_rating_bar.dart';
import 'package:provider/provider.dart';

class TvDetailPage extends StatefulWidget {
  static const String routeName = '/detail-tv';

  final int id;
  const TvDetailPage({super.key, required this.id});

  @override
  State<TvDetailPage> createState() => _TvDetailPageState();
}

class _TvDetailPageState extends State<TvDetailPage> {
  @override
  void initState() {
    super.initState();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      final notifier = context.read<TvDetailNotifier>();
      notifier.fetchTvDetail(widget.id);
      notifier.loadWatchlistStatus(widget.id);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Consumer<TvDetailNotifier>(
        builder: (context, provider, child) {
          if (provider.tvState == RequestState.loading) {
            return const Center(child: CircularProgressIndicator());
          }

          if (provider.tvState == RequestState.loaded) {
            final tv = provider.tv;
            if (tv == null) {
              return const Center(child: CircularProgressIndicator());
            }

            return SafeArea(
              child: TvDetailContent(
                tv: tv,
                recommendations: provider.tvRecommendations,
                isAddedWatchlist: provider.isAddedToWatchlist,
              ),
            );
          }

          final msg = provider.message.isNotEmpty ? provider.message : 'Error';
          return Center(child: Text(msg));
        },
      ),
    );
  }
}

class TvDetailContent extends StatelessWidget {
  final TvDetail tv;
  final List<Tv> recommendations;
  final bool isAddedWatchlist;

  const TvDetailContent({
    super.key,
    required this.tv,
    required this.recommendations,
    required this.isAddedWatchlist,
  });

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final posterPath = (tv.posterPath ?? '').trim();

    return Stack(
      children: [
        // Background poster (safe null)
        posterPath.isEmpty
            ? Container(
                width: screenWidth,
                height: 300,
                color: Colors.black12,
                alignment: Alignment.center,
                child: const Icon(Icons.tv, size: 64),
              )
            : CachedNetworkImage(
                imageUrl: '$baseImageUrl$posterPath',
                width: screenWidth,
                fit: BoxFit.cover,
                placeholder: (context, url) =>
                    const Center(child: CircularProgressIndicator()),
                errorWidget: (context, url, error) => const Icon(Icons.error),
              ),

        Container(
          margin: const EdgeInsets.only(top: 56),
          child: DraggableScrollableSheet(
            minChildSize: 0.25,
            builder: (context, scrollController) {
              return Container(
                decoration: const BoxDecoration(
                  color: kRichBlack,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
                ),
                padding: const EdgeInsets.only(left: 16, top: 16, right: 16),
                child: Stack(
                  children: [
                    Container(
                      margin: const EdgeInsets.only(top: 16),
                      child: SingleChildScrollView(
                        controller: scrollController,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(tv.name, style: kHeading5),

                            ElevatedButton(
                              onPressed: () async {
                                final notifier =
                                    context.read<TvDetailNotifier>();

                                if (!isAddedWatchlist) {
                                  await notifier.addWatchlist(tv);
                                } else {
                                  await notifier.removeFromWatchlist(tv);
                                }

                                if (!context.mounted) return;

                                final message = notifier.watchlistMessage;

                                if (message ==
                                        TvDetailNotifier
                                            .watchlistAddSuccessMessage ||
                                    message ==
                                        TvDetailNotifier
                                            .watchlistRemoveSuccessMessage) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text(message)),
                                  );
                                } else {
                                  showDialog(
                                    context: context,
                                    builder: (_) => AlertDialog(
                                      content: Text(message),
                                    ),
                                  );
                                }
                              },
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    isAddedWatchlist ? Icons.check : Icons.add,
                                  ),
                                  const SizedBox(width: 8),
                                  const Text('Watchlist'),
                                ],
                              ),
                            ),

                            const SizedBox(height: 6),
                            Text(_showGenres(tv.genres)),
                            const SizedBox(height: 2),
                            Text(_showSeasonsEpisodes(
                              tv.numberOfSeasons,
                              tv.numberOfEpisodes,
                            )),
                            const SizedBox(height: 2),
                            Text(_showLastAirDate(tv.lastAirDate)),
                            const SizedBox(height: 8),

                            Row(
                              children: [
                                RatingBarIndicator(
                                  rating: tv.voteAverage / 2,
                                  itemCount: 5,
                                  itemBuilder: (context, index) => const Icon(
                                    Icons.star,
                                    color: kMikadoYellow,
                                  ),
                                  itemSize: 24,
                                ),
                                const SizedBox(width: 8),
                                Text('${tv.voteAverage}'),
                              ],
                            ),

                            const SizedBox(height: 16),
                            Text('Overview', style: kHeading6),
                            Text(tv.overview),
                            const SizedBox(height: 16),

                            // Season detail
                            SeasonList(
                              seasons: tv.seasons,
                              onTap: (season) {
                                Navigator.pushNamed(
                                  context,
                                  SeasonDetailPage.routeName,
                                  arguments: {
                                    'tvId': tv.id,
                                    'seasonNumber': season.seasonNumber,
                                  },
                                );
                              },
                            ),

                            const SizedBox(height: 16),
                            Text('Recommendations', style: kHeading6),

                            Consumer<TvDetailNotifier>(
                              builder: (context, data, child) {
                                if (data.recommendationState ==
                                    RequestState.loading) {
                                  return const Center(
                                    child: CircularProgressIndicator(),
                                  );
                                }

                                if (data.recommendationState ==
                                    RequestState.error) {
                                  final msg = data.message.isNotEmpty
                                      ? data.message
                                      : 'Failed to load recommendations';
                                  return Text(msg);
                                }

                                if (data.recommendationState ==
                                    RequestState.loaded) {
                                  return SizedBox(
                                    height: 150,
                                    child: ListView.builder(
                                      scrollDirection: Axis.horizontal,
                                      itemCount: recommendations.length,
                                      itemBuilder: (context, index) {
                                        final tvRec = recommendations[index];
                                        final recPoster =
                                            (tvRec.posterPath ?? '').trim();

                                        if (recPoster.isEmpty) {
                                          return const SizedBox.shrink();
                                        }

                                        return Padding(
                                          padding: const EdgeInsets.all(4.0),
                                          child: InkWell(
                                            onTap: () {
                                              Navigator.pushReplacementNamed(
                                                context,
                                                TvDetailPage.routeName,
                                                arguments: tvRec.id,
                                              );
                                            },
                                            child: ClipRRect(
                                              borderRadius:
                                                  const BorderRadius.all(
                                                Radius.circular(8),
                                              ),
                                              child: CachedNetworkImage(
                                                imageUrl:
                                                    '$baseImageUrl$recPoster',
                                                width: 100,
                                                fit: BoxFit.cover,
                                                placeholder: (context, url) =>
                                                    const Center(
                                                  child:
                                                      CircularProgressIndicator(),
                                                ),
                                                errorWidget:
                                                    (context, url, error) =>
                                                        const Icon(Icons.error),
                                              ),
                                            ),
                                          ),
                                        );
                                      },
                                    ),
                                  );
                                }

                                return const SizedBox.shrink();
                              },
                            ),

                            const SizedBox(height: 24),
                          ],
                        ),
                      ),
                    ),
                    Align(
                      alignment: Alignment.topCenter,
                      child: Container(
                        color: Colors.white,
                        height: 4,
                        width: 48,
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ),

        Padding(
          padding: const EdgeInsets.all(8.0),
          child: CircleAvatar(
            backgroundColor: kRichBlack,
            foregroundColor: Colors.white,
            child: IconButton(
              icon: const Icon(Icons.arrow_back),
              onPressed: () => Navigator.pop(context),
            ),
          ),
        ),
      ],
    );
  }

  String _showGenres(List<Genre> genres) {
    if (genres.isEmpty) return '';
    return genres.map((g) => g.name).join(', ');
  }

  String _showSeasonsEpisodes(int seasons, int episodes) {
    return '$seasons Season • $episodes Episode';
  }

  String _showLastAirDate(String? lastAirDate) {
    final v = (lastAirDate ?? '').trim();
    if (v.isEmpty) return '';
    return 'Last Air Date: $v';
  }
}
