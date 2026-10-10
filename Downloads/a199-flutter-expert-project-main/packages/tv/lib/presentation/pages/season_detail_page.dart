import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/common/constants.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/presentation/provider/season_detail_notifier.dart';
import 'package:ditonton/presentation/widgets/episode_list.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

class SeasonDetailPage extends StatefulWidget {
  static const routeName = '/season-detail';

  final int tvId;
  final int seasonNumber;

  const SeasonDetailPage({
    super.key,
    required this.tvId,
    required this.seasonNumber,
  });

  @override
  State<SeasonDetailPage> createState() => _SeasonDetailPageState();
}

class _SeasonDetailPageState extends State<SeasonDetailPage> {
  @override
  void initState() {
    super.initState();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<SeasonDetailNotifier>().fetchSeasonDetail(
            tvId: widget.tvId,
            seasonNumber: widget.seasonNumber,
          );
    });
  }

  String _safeText(String? value, {String fallback = '-'}) {
    final v = (value ?? '').trim();
    return v.isEmpty ? fallback : v;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Season Detail')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Consumer<SeasonDetailNotifier>(
            builder: (context, notifier, _) {
              // LOADING
              if (notifier.state == RequestState.loading) {
                return const Center(child: CircularProgressIndicator());
              }

              // ERROR
              if (notifier.state == RequestState.error) {
                return Center(
                  key: const Key('error_message'),
                  child: Text(notifier.message),
                );
              }

              // LOADED
              if (notifier.state == RequestState.loaded) {
                final season = notifier.season;
                if (season == null) {
                  return const Center(child: CircularProgressIndicator());
                }

                final name = _safeText(season.name);
                final overview = _safeText(season.overview);
                final airDate = (season.airDate ?? '').trim();
                final posterPath = (season.posterPath ?? '').trim();

                final episodes = season.episodes;
                final subtitle = [
                  'Season ${season.seasonNumber}',
                  '${episodes.length} Episode',
                  if (airDate.isNotEmpty) airDate,
                ].join(' • ');

                return SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: kHeading5),
                      const SizedBox(height: 8),
                      Text(
                        subtitle,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                      const SizedBox(height: 12),
                      ClipRRect(
                        borderRadius:
                            const BorderRadius.all(Radius.circular(12)),
                        child: posterPath.isEmpty
                            ? Container(
                                height: 220,
                                width: double.infinity,
                                color: Colors.black12,
                                alignment: Alignment.center,
                                child: const Icon(Icons.tv, size: 48),
                              )
                            : CachedNetworkImage(
                                imageUrl: '$baseImageUrl$posterPath',
                                height: 220,
                                width: double.infinity,
                                fit: BoxFit.cover,
                                placeholder: (_, __) => const SizedBox(
                                  height: 220,
                                  child: Center(
                                      child: CircularProgressIndicator()),
                                ),
                                errorWidget: (_, __, ___) => Container(
                                  height: 220,
                                  width: double.infinity,
                                  color: Colors.black12,
                                  alignment: Alignment.center,
                                  child: const Icon(Icons.tv, size: 48),
                                ),
                              ),
                      ),
                      const SizedBox(height: 16),
                      Text('Overview', style: kHeading6),
                      const SizedBox(height: 6),
                      Text(overview),
                      const SizedBox(height: 18),
                      Text('Episodes', style: kHeading6),
                      const SizedBox(height: 8),
                      EpisodeList(episodes: episodes),
                    ],
                  ),
                );
              }

              // FALLBACK (kalau state belum kebentuk)
              return const SizedBox.shrink();
            },
          ),
        ),
      ),
    );
  }
}
